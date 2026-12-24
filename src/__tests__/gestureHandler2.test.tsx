import React from 'react'
import { Text } from 'react-native'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler-2/jest-utils'

import { Bubble } from '../Bubble'
import { Chat } from '../Chat'
import { ChatList } from '../ChatList'
import { RecordButton } from '../components/RecordButton'
import { IMessage } from '../Models'
import { waitForRows } from './waitForRows'

// The real version 2, which Expo SDK 57 and older install (#75).
jest.mock('react-native-gesture-handler', () => jest.requireActual('react-native-gesture-handler-2'))
jest.mock('react-native-gesture-handler-2/src/RNGestureHandlerModule', () =>
  jest.requireActual('react-native-gesture-handler-2/src/mocks/mocks'))
jest.mock('react-native-gesture-handler-2/lib/commonjs/RNGestureHandlerModule', () =>
  jest.requireActual('react-native-gesture-handler-2/lib/commonjs/mocks/mocks'))

const ME = { _id: 1 }
const HELLO: IMessage = { _id: 'hello', text: 'Hello', createdAt: new Date(2026, 0, 1), user: { _id: 2, name: 'Ann' } }

const renderChat = async (props?: Partial<React.ComponentProps<typeof Chat>>) => {
  await render(<Chat messages={[HELLO]} user={ME} onSend={() => {}} {...props} />)
  await waitForRows()
}

describe('with gesture-handler 2', () => {
  it('is really tested against it', () => {
    expect(jest.requireMock('react-native-gesture-handler')).not.toHaveProperty('usePanGesture')
  })

  it('shows a chat', async () => {
    await renderChat()
    expect(screen.getByText('Hello')).toBeTruthy()
  })

  it('replies on a swipe past the threshold, and not on a cancelled one', async () => {
    const onSwipe = jest.fn()
    await renderChat({ reply: { swipe: { isEnabled: true, onSwipe } } })
    const swipe = (end: State) => act(() => {
      fireGestureHandler(getByGestureTestId('swipe-to-reply'), [
        { state: State.BEGAN },
        { state: State.ACTIVE, translationX: -20 },
        { translationX: -90 },
        { state: end, translationX: -90 },
      ])
    })
    await swipe(State.CANCELLED)
    expect(onSwipe).not.toHaveBeenCalled()
    await swipe(State.END)
    expect(onSwipe).toHaveBeenCalledTimes(1)
  })

  it('opens the reactions on a long press on a message, and takes a tap', async () => {
    const onPressMessage = jest.fn()
    await render(
      <GestureHandlerRootView>
        <Bubble
          currentMessage={HELLO}
          position='left'
          onPressMessage={onPressMessage}
          reactions={{ isEnabled: true, renderReactionPicker: ({ visible }) => visible ? <Text>picker</Text> : null }}
        />
      </GestureHandlerRootView>
    )
    await act(() => {
      fireGestureHandler(getByGestureTestId('message-tap'), [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }])
    })
    expect(onPressMessage).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('picker')).toBeNull()

    await act(() => {
      fireGestureHandler(getByGestureTestId('message-long-press'), [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }])
    })
    expect(screen.getByText('picker')).toBeTruthy()
  })

  it('records on a hold, and sends on the release', async () => {
    const onStart = jest.fn()
    const onFinish = jest.fn()
    await render(
      <GestureHandlerRootView>
        <RecordButton mode='voice' phase='idle' onTap={() => {}} onStart={onStart} onFinish={onFinish} onLock={() => {}} onSend={() => {}} />
      </GestureHandlerRootView>
    )
    await act(() => {
      fireGestureHandler(getByGestureTestId('record-hold'), [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }])
    })
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onFinish).toHaveBeenCalledWith(false)
  })

  it('opens a chat of the list on a press', async () => {
    const onPressChat = jest.fn()
    await render(<ChatList chats={[{ id: 'ann', title: 'Ann' }]} onPressChat={onPressChat} />)
    await waitForRows()
    await fireEvent.press(screen.getByLabelText('Ann'))
    expect(onPressChat).toHaveBeenCalledTimes(1)
  })
})
