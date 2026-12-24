import React from 'react'
import { Keyboard, View } from 'react-native'
import { act, fireEvent, render } from '@testing-library/react-native'

import { Chat, ChatProps, IMessage } from '..'
import { waitForRows } from './waitForRows'

const ME = { _id: 1, name: 'Me' }
const MESSAGES: IMessage[] = [
  { _id: 2, text: 'A reply that is still being written', createdAt: new Date(2026, 0, 2, 10, 1), user: { _id: 2 } },
  { _id: 1, text: 'A question', createdAt: new Date(2026, 0, 2, 10, 0), user: ME },
]

type Handler = (event?: unknown) => void

/** The chat's list, by its handlers. */
const mountList = async (props: Partial<ChatProps<IMessage>> = {}) => {
  jest
    .spyOn(View.prototype as unknown as { measureInWindow: unknown }, 'measureInWindow' as never)
    .mockImplementation(((callback: (x: number, y: number) => void) => callback(0, 0)) as never)
  const utils = await render(<Chat messages={MESSAGES} onSend={() => {}} user={ME} {...props} />)
  await fireEvent(utils.getByTestId('GC_WRAPPER'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  })
  await waitForRows()
  let list = utils.getByText('A question').parent
  while (list && list.type !== 'RCTScrollView')
    list = list.parent
  const handlers = list!.props as Record<string, Handler | undefined>
  const call = (name: string, event?: unknown) => act(async () => handlers[name]?.(event))
  const touch = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y, touches: [] } })
  return {
    call,
    press: (x = 200, y = 300) => call('onResponderGrant', touch(x, y)),
    release: (x = 200, y = 300) => call('onResponderRelease', touch(x, y)),
  }
}

// React Native closes the keyboard only if the list has not moved while the finger was down. One that
// keeps up with a reply being written moves all the time.
describe('a tap on the chat', () => {
  let dismiss: jest.SpyInstance
  beforeEach(() => {
    dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {})
  })
  afterEach(() => jest.restoreAllMocks())

  it('closes the keyboard, whether the list moves by itself or not', async () => {
    const { press, release } = await mountList()
    await press(200, 300)
    await release(202, 301)
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  it('only stops the list when it was flung', async () => {
    const { call, press, release } = await mountList()
    await call('onScrollBeginDrag')
    await call('onScrollEndDrag')
    await call('onMomentumScrollBegin')
    await press()
    await call('onMomentumScrollEnd')
    await release()
    await press()
    await release()
    expect(dismiss).not.toHaveBeenCalled()

    await new Promise(resolve => setTimeout(resolve, 60))
    await press()
    await release()
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  // On Android the list's own scrolls begin like a fling, and never end.
  it('closes the keyboard when the list has set out by itself', async () => {
    const { call, press, release } = await mountList()
    await call('onMomentumScrollBegin')
    await press()
    await release()
    expect(dismiss).toHaveBeenCalledTimes(1)
  })

  it('is one that stays in its place', async () => {
    const { press, release } = await mountList()
    await press(200, 300)
    await release(200, 330)
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('leaves the keyboard alone in an app that keeps it for taps', async () => {
    const { press, release } = await mountList({ listProps: { keyboardShouldPersistTaps: 'always' } })
    await press()
    await release()
    expect(dismiss).not.toHaveBeenCalled()
  })

  it('is still told to the app', async () => {
    const onResponderRelease = jest.fn()
    const { press, release } = await mountList({ listProps: { onResponderRelease } })
    await press()
    await release()
    expect(onResponderRelease).toHaveBeenCalledTimes(1)
    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})
