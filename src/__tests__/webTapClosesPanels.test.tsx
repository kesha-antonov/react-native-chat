import React from 'react'
import { Platform } from 'react-native'
import { fireEvent, renderHook } from '@testing-library/react-native'

import { ComposerPanelsContext } from '../components/composerPanels'
import { MessagesContainer } from '../MessagesContainer'
import { usePointerToClosePanels } from '../MessagesContainer/useTapToClosePanels'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'

const at = (pageX: number, pageY: number) => ({ nativeEvent: { pageX, pageY } }) as never

const setup = async () => {
  const close = jest.fn()
  const { result } = await renderHook(() => usePointerToClosePanels(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <ComposerPanelsContext.Provider value={{ close, setCloser: () => {} }}>{children}</ComposerPanelsContext.Provider>
    ),
  })
  return { close, handlers: result.current }
}

afterEach(() => {
  jest.restoreAllMocks()
})

// A browser's touch has no `pageX` of its own and a mouse makes no touches: the emoji keyboard stayed open.
describe('a tap on the chat, on the web', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
  })

  it('closes the emoji keyboard', async () => {
    const { close, handlers } = await setup()
    handlers?.onPointerDown(at(200, 300))
    handlers?.onPointerUp(at(202, 301))
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('leaves it open when the pointer has moved, or came down somewhere else', async () => {
    const { close, handlers } = await setup()
    handlers?.onPointerUp(at(200, 300))
    handlers?.onPointerDown(at(200, 300))
    handlers?.onPointerUp(at(200, 340))
    expect(close).not.toHaveBeenCalled()
  })

  it('is wired to the messages', async () => {
    const close = jest.fn()
    const { getByText } = await render(
      <ComposerPanelsContext.Provider value={{ close, setCloser: () => {} }}>
        <MessagesContainer messages={[DEFAULT_TEST_MESSAGE]} user={{ _id: 1 }} />
      </ComposerPanelsContext.Provider>
    )
    const message = getByText(DEFAULT_TEST_MESSAGE.text)
    await fireEvent(message, 'pointerDown', at(200, 300))
    await fireEvent(message, 'pointerUp', at(202, 301))
    expect(close).toHaveBeenCalledTimes(1)
  })
})

it('is left to the touches on iOS and Android', async () => {
  expect((await setup()).handlers).toBeUndefined()
})
