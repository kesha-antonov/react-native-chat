import React, { useState } from 'react'
import { Text, TextInput } from 'react-native'
import { act, fireEvent, render } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { Chat, ChatHandle, ChatProps, IMessage } from '..'
import { waitForRows } from './waitForRows'

const ME = { _id: 1, name: 'Me' }
const PLACEHOLDER = 'Type a message...'
const MINE: IMessage = { _id: 'mine', text: 'Typo', createdAt: new Date(2026, 0, 1), user: ME }

async function renderChat (props: Partial<ChatProps<IMessage>> = {}, isControlled = false) {
  const sent: string[] = []
  function App () {
    const [text, setText] = useState('')
    return (
      <Chat
        messages={[MINE]}
        user={ME}
        // Sends what it was rendered with, as the built-in button does.
        renderSend={({ text: shown, onSend }) => (
          <Text onPress={() => onSend?.({ text: shown?.trim() ?? '' }, true)}>Go</Text>
        )}
        {...props}
        {...(isControlled ? { text, textInputProps: { onChangeText: setText } } : null)}
        onSend={messages => {
          sent.push(...messages.map(message => message.text))
        }}
      />
    )
  }
  const screen = await render(<App />)
  await fireEvent(screen.getByTestId('GC_WRAPPER'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  })
  await waitForRows()

  let eventCount = 0
  /** What the native field reports when a key changes its text. */
  const reportText = (text: string, timeStamp = performance.now()) => {
    const { props: input } = screen.getByTestId(PLACEHOLDER)
    eventCount += 1
    input.onChange?.({ nativeEvent: { text, eventCount }, timeStamp })
    input.onChangeText(text)
  }
  /** An edit from the emoji panel: no change event of the field comes with it. */
  const pickEmoji = (text: string) => screen.getByTestId(PLACEHOLDER).props.onChangeText(text)
  const pressSend = () => screen.getByText('Go').props.onPress()
  /** The return key of a single-line composer. */
  const pressReturn = () => screen.getByTestId(PLACEHOLDER).props.onSubmitEditing({ nativeEvent: {} })
  return {
    ...screen,
    sent,
    reportText,
    pickEmoji,
    pressSend,
    pressReturn,
    /** Several events JavaScript was too busy to handle one by one: nothing renders between them. */
    atOnce: (...events: (() => void)[]) => act(async () => {
      events.forEach(event => event())
    }),
    field: () => screen.getByTestId(PLACEHOLDER).props.value,
  }
}

describe.each([
  ['text the chat keeps', false],
  ['text the app controls', true],
])('%s', (_name, isControlled) => {
  it('goes out whole when the last letters and the press came together', async () => {
    const { atOnce, reportText, pressSend, sent, field } = await renderChat({}, isControlled)
    await atOnce(() => reportText('sev'))
    await atOnce(() => reportText('seven'), () => reportText('seven eight'), pressSend)

    expect(sent).toEqual(['seven eight'])
    expect(field()).toBe('')
  })

  it('does not come back with a key pressed before the field was cleared', async () => {
    const { atOnce, reportText, pressSend, sent, field } = await renderChat({}, isControlled)
    await atOnce(() => reportText('One'))
    await atOnce(pressSend)
    await atOnce(() => reportText('OneT'))
    expect(field()).toBe('T')

    await atOnce(() => reportText('Two'))
    await atOnce(pressSend)
    expect(sent).toEqual(['One', 'Two'])
  })

  it('does not come back with such a key when JavaScript gets to it much later', async () => {
    const { atOnce, reportText, pressSend, field } = await renderChat({}, isControlled)
    await atOnce(() => reportText('One'))
    await atOnce(pressSend)
    const pressedAt = performance.now()
    await act(() => new Promise(resolve => setTimeout(resolve, 300)))
    await atOnce(() => reportText('OneT', pressedAt))

    expect(field()).toBe('T')
  })

  it('does not come back when that key came together with the press', async () => {
    const { atOnce, reportText, pressSend, sent, field } = await renderChat({}, isControlled)
    await atOnce(() => reportText('One'))
    await atOnce(pressSend, () => reportText('OneT'))

    expect(sent).toEqual(['One'])
    expect(field()).toBe('T')
  })

  it('goes out once when the button was pressed twice before the first press was seen to', async () => {
    const { atOnce, reportText, pressSend, sent, field } = await renderChat({}, isControlled)
    await atOnce(() => reportText('One'))
    await atOnce(pressSend, pressSend)

    expect(sent).toEqual(['One'])
    expect(field()).toBe('')
  })

  it('goes out whole, and once, with the return key too', async () => {
    const { atOnce, reportText, pressReturn, sent, field } = await renderChat({ isMultiline: false }, isControlled)
    await atOnce(() => reportText('sev'))
    await atOnce(() => reportText('seven eight'), pressReturn, pressReturn)

    expect(sent).toEqual(['seven eight'])
    expect(field()).toBe('')
  })

  it('has the emoji picked right before the press', async () => {
    const { atOnce, reportText, pickEmoji, pressSend, sent } = await renderChat({}, isControlled)
    await atOnce(() => reportText('Hi'))
    await atOnce(() => pickEmoji('Hi!'), pressSend)

    expect(sent).toEqual(['Hi!'])
  })
})

describe.each([
  ['the chat keeps', false],
  ['the app controls', true],
])('an edited message, over a draft %s', (_name, isControlled) => {
  const editMine = async (onEditMessage: jest.Mock, chatRef?: React.Ref<ChatHandle>) => {
    const chat = await renderChat({ onEditMessage, chatRef }, isControlled)
    await chat.atOnce(() => chat.reportText('Draft'))
    await act(() => {
      fireGestureHandler(getByGestureTestId('message-long-press'), [
        { state: State.BEGAN },
        { state: State.ACTIVE },
        { state: State.END },
      ])
    })
    await fireEvent.press(chat.getByText('Edit'))
    expect(chat.field()).toBe('Typo')
    return chat
  }

  it('restores the draft when the host dismisses an edit', async () => {
    const chatRef = React.createRef<ChatHandle>()
    const onEditMessage = jest.fn()
    const { field } = await editMine(onEditMessage, chatRef)
    await act(() => chatRef.current?.dismissInteractions?.())
    expect(field()).toBe('Draft')
    expect(onEditMessage).not.toHaveBeenCalled()
  })

  it('is saved with the letters that came together with the press', async () => {
    const onEditMessage = jest.fn()
    const { atOnce, reportText, pressSend, field } = await editMine(onEditMessage)
    await atOnce(() => reportText('Typos'), () => reportText('Typos fixed'), pressSend)

    expect(onEditMessage.mock.calls).toEqual([[MINE, 'Typos fixed']])
    expect(field()).toBe('Draft')
  })

  it('is saved once, and the draft from before it stays a draft', async () => {
    const onEditMessage = jest.fn()
    const { atOnce, reportText, pressSend, sent, field } = await editMine(onEditMessage)
    await atOnce(() => reportText('Typos'))
    await atOnce(pressSend, pressSend)

    expect(onEditMessage).toHaveBeenCalledTimes(1)
    expect(sent).toEqual([])
    expect(field()).toBe('Draft')
  })

  it('does not take the place of that draft with a key pressed before the draft was back', async () => {
    const { atOnce, reportText, pressSend, field } = await editMine(jest.fn())
    await atOnce(() => reportText('Typos'))
    await atOnce(pressSend)
    await atOnce(() => reportText('Typos!'))

    expect(field()).toBe('Draft!')
  })
})

describe('messages an app makes itself', () => {
  const PHOTO = { image: 'https://example.com/photo.jpg' }
  const sendAll = (messages: Partial<IMessage>[]): Partial<ChatProps<IMessage>> => ({
    renderSend: ({ onSend }) => (
      <Text onPress={() => messages.forEach(message => onSend?.(message, true))}>Go</Text>
    ),
  })

  it.each<[string, Partial<IMessage>[]]>([
    ['photos with no caption', [{ ...PHOTO, text: '' }, { ...PHOTO, text: '' }]],
    ['photos with one caption', [{ ...PHOTO, text: 'Look' }, { ...PHOTO, text: 'Look' }]],
    ['a kind of its own with no text', [{ text: '', sticker: 'wave' }, { text: '', sticker: 'smile' }] as Partial<IMessage>[]],
  ])('all go out: %s', async (_name, messages) => {
    const { atOnce, reportText, pressSend, sent } = await renderChat(sendAll(messages))
    await atOnce(() => reportText(messages[0].text ?? ''))
    await atOnce(pressSend)

    expect(sent).toEqual(messages.map(({ text }) => text))
  })

  it('take no letters along that came together with the press', async () => {
    const { atOnce, reportText, pressSend, sent } = await renderChat(sendAll([{ ...PHOTO, text: '' }]))
    await atOnce(() => reportText('Lo'), pressSend)

    expect(sent).toEqual([''])
  })
})

it('the caret is put after a key pressed before the field was cleared', async () => {
  const textInputRef = React.createRef<React.ComponentRef<typeof TextInput>>()
  const { atOnce, reportText, pressSend } = await renderChat({ textInputRef })
  const setSelection = jest.fn()
  Object.assign(textInputRef.current!, { setSelection })
  await atOnce(() => reportText('One'))
  await atOnce(pressSend)
  expect(setSelection).not.toHaveBeenCalled()

  await atOnce(() => reportText('OneT'), () => reportText('OneTw'))
  expect(setSelection.mock.calls).toEqual([[2, 2]])
})

it('a change that is not from the native field is left as it is', async () => {
  const { getByTestId, pressSend, atOnce, field } = await renderChat()
  await fireEvent.changeText(getByTestId(PLACEHOLDER), 'Hello')
  await atOnce(pressSend)
  await fireEvent.changeText(getByTestId(PLACEHOLDER), 'Hello again')

  expect(field()).toBe('Hello again')
})

it('the app still hears of the change event', async () => {
  const onChange = jest.fn()
  const { atOnce, reportText } = await renderChat({ textInputProps: { onChange } })
  await atOnce(() => reportText('One'))

  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ nativeEvent: { text: 'One', eventCount: 1 } }))
})
