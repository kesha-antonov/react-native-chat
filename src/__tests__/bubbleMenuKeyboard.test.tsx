import { Platform } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'

import { useBubbleMenu } from '../Bubble/BubbleMenu'
import { keyboardUp } from './keyboardUp'

/** Holds a message at (50, 300), which is measured at 700 once the keyboard is down. */
const hold = async ({ os, isUp }: { os: typeof Platform.OS, isUp: boolean }) => {
  jest.replaceProperty(Platform, 'OS', os)
  jest.spyOn(Reanimated, 'measure')
    .mockReturnValue({ x: 0, y: 0, pageX: 10, pageY: 700, width: 200, height: 80 })
  const onDismiss = jest.fn()
  const keyboard = keyboardUp({ isUp, onDismiss })
  const { result, unmount } = await renderHook(() => useBubbleMenu())
  await act(async () => result.current.open(50, 300))
  return { menu: result, keyboard, onDismiss, unmount }
}

describe('holding a message with the keyboard up', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('opens the menu on Android once the keyboard is down, where the message has gone to', async () => {
    const { menu, keyboard, onDismiss } = await hold({ os: 'android', isUp: true })
    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(menu.current.isPickerVisible).toBe(false)

    await act(async () => keyboard.says('keyboardDidHide'))

    expect(menu.current.isPickerVisible).toBe(true)
    expect(menu.current.pickerAnchor).toEqual({ pageX: 10, pageY: 700, bubbleWidth: 200, bubbleHeight: 80 })
    // The message has left the finger: the menu goes by the message's place.
    expect(menu.current.touchPoint).toEqual({ touchX: 50, touchY: undefined })
  })

  it('stops waiting for the keyboard with a message that is gone', async () => {
    const { keyboard, unmount } = await hold({ os: 'android', isUp: true })
    await unmount()
    await act(async () => keyboard.says('keyboardDidHide'))
    expect(Reanimated.measure).not.toHaveBeenCalled()
  })

  it.each([
    { os: 'android' as const, isUp: false },
    { os: 'ios' as const, isUp: true },
  ])('opens it at once on $os with the keyboard up: $isUp', async args => {
    const { menu, onDismiss } = await hold(args)
    expect(onDismiss).not.toHaveBeenCalled()
    expect(menu.current.isPickerVisible).toBe(true)
    expect(menu.current.touchPoint).toEqual({ touchX: 50, touchY: 300 })
  })
})
