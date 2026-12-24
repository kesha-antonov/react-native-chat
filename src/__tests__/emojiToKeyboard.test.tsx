import React from 'react'
import { act, renderHook } from '@testing-library/react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import { useSharedValue } from 'react-native-reanimated'

import { KeyboardLift, KeyboardLiftContext, useLiftingPanel } from '../components/keyboardLift'
import { useEmojiKeyboard } from '../emoji/EmojiKeyboard'
import { keyboardUp } from './keyboardUp'

const HEIGHT = 336

// The panel stays under the keyboard until that is up: gone sooner, it left a hole for it to rise
// over, and the list took its room at the end from a keyboard still some way short.
describe('the emoji panel making way for the keyboard', () => {
  afterEach(() => jest.restoreAllMocks())

  const mount = async () => {
    const { says } = keyboardUp()

    let lift!: KeyboardLift
    const keyboard = {} as ReturnType<typeof useReanimatedKeyboardAnimation>
    const Chat = ({ children }: { children: React.ReactNode }) => {
      keyboard.progress = useSharedValue(0)
      keyboard.height = useSharedValue(0)
      jest.mocked(useReanimatedKeyboardAnimation).mockReturnValue(keyboard)
      lift = {
        offset: 34,
        lift: useSharedValue(0),
        room: useSharedValue(0),
        panel: useLiftingPanel(),
        isMoving: useSharedValue(false),
        isDragged: useSharedValue(false),
      }
      return <KeyboardLiftContext.Provider value={lift}>{children}</KeyboardLiftContext.Provider>
    }
    const { result } = await renderHook(
      () => useEmojiKeyboard({ isEnabled: true, focusComposer: () => {}, defaultHeight: 200 }),
      { wrapper: Chat }
    )
    await act(async () => result.current.toggle())
    expect(result.current.isOpen).toBe(true)

    return {
      says,
      goal: lift.panel.goal,
      panel: result,
      // iOS gives the keyboard's end at its start, and moves what follows it there by itself.
      startKeyboard: () => {
        lift.isMoving.set(true)
        keyboard.progress.set(1)
        keyboard.height.set(-HEIGHT)
      },
      endKeyboard: () => {
        lift.isMoving.set(false)
        says('keyboardDidShow', { height: HEIGHT })
      },
      isKeyboardUp: () => {
        keyboard.progress.set(1)
        keyboard.height.set(-HEIGHT)
      },
    }
  }

  it('stays until the keyboard is up when the field hears of its focus late', async () => {
    const { panel, startKeyboard, endKeyboard } = await mount()
    startKeyboard()
    await act(async () => panel.current.onComposerFocus())
    expect(panel.current.isOpen).toBe(true)

    await act(async () => endKeyboard())
    expect(panel.current.isOpen).toBe(false)
  })

  it('stays until the keyboard is up when the field hears of its focus first', async () => {
    const { panel, startKeyboard, endKeyboard } = await mount()
    await act(async () => panel.current.onComposerFocus())
    startKeyboard()
    expect(panel.current.isOpen).toBe(true)

    await act(async () => endKeyboard())
    expect(panel.current.isOpen).toBe(false)
  })

  it('sets out with the keyboard when both are to go, and changes the screen after that', async () => {
    const { panel, goal, says, isKeyboardUp } = await mount()
    isKeyboardUp()
    await act(async () => panel.current.close())
    // The lift takes the panel down in the moment the keyboard sets out (`useKeyboardLift`).
    expect(goal.get()).toBe(0)
    expect(panel.current.isOpen).toBe(true)

    await act(async () => says('keyboardWillHide'))
    expect(panel.current.isOpen).toBe(false)
  })

  it('goes at once when the keyboard is up already', async () => {
    const { panel, isKeyboardUp } = await mount()
    isKeyboardUp()
    await act(async () => panel.current.onComposerFocus())
    expect(panel.current.isOpen).toBe(false)
  })
})
