import { Platform } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'
import { KeyboardHandler, NativeEvent, useKeyboardHandler, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import * as Reanimated from 'react-native-reanimated'

import { useKeyboardLift } from '../components/keyboardLift'
import { SEARCH_MODE_HEIGHT } from '../components/liftPlan'

/** The space below the chat and the home indicator's inset, which the keyboard covers first. */
const OFFSET = 34
const HEIGHT = 336
const LIFT = HEIGHT - OFFSET

const setup = async (os: typeof Platform.OS) => {
  jest.replaceProperty(Platform, 'OS', os)
  // Worked out as they are read: Reanimated's stand-in does it as the hook renders.
  jest.spyOn(Reanimated, 'useDerivedValue').mockImplementation(updater =>
    ({
      get: updater,
      get value () {
        return updater()
      },
    }) as never)
  const handlers: KeyboardHandler[] = []
  jest.mocked(useKeyboardHandler).mockImplementation(handler => {
    handlers.push(handler)
  })
  // What is on the screen. A worklet keeps the `measure` of its render, so this comes before it.
  const shown = { lift: 0, probe: 0 }
  const placeOf = new Map<unknown, () => { pageX: number, pageY: number }>()
  jest.spyOn(Reanimated, 'measure').mockImplementation(ref => placeOf.get(ref)?.() as Reanimated.MeasuredDimensions)
  const { result: { current: { lift, room, panel, composerRef, probe } } } = await renderHook(() => useKeyboardLift(OFFSET))
  placeOf.set(composerRef, () => ({ pageX: 0, pageY: 700 - shown.lift }))
  placeOf.set(probe.ref, () => ({ pageX: shown.probe, pageY: 0 }))
  const now = () => ({ lift: lift.get(), room: room.get() })
  const opened = now()

  // After every handler Reanimated puts its changes there, unless React is busy with its own.
  const react = { isBusy: false }
  const commit = () => {
    if (!react.isBusy)
      Object.assign(shown, { lift: lift.get(), probe: probe.place.get() })
  }
  commit()
  const move = async (name: keyof KeyboardHandler, height: number, afterEach: () => void = () => {}) => {
    const event = { height } as NativeEvent
    await act(async () => handlers.forEach(handler => {
      handler[name]?.(event)
      commit()
      afterEach()
    }))
    return now()
  }
  return { panel, opened, move, react, handlers, lift }
}

/** What the keyboard library knows of the keyboard when the chat opens. */
const openOverKeyboard = () => jest.mocked(useReanimatedKeyboardAnimation).mockReturnValue({
  height: { value: -HEIGHT, get: () => -HEIGHT },
  progress: { value: 1, get: () => 1 },
} as ReturnType<typeof useReanimatedKeyboardAnimation>)

describe('useKeyboardLift', () => {
  afterEach(() => jest.restoreAllMocks())

  it('goes all the way as the keyboard sets out on iOS, which animates it from there', async () => {
    const { move } = await setup('ios')
    expect(await move('onStart', HEIGHT)).toEqual({ lift: LIFT, room: LIFT })
    expect(await move('onStart', 0)).toEqual({ lift: 0, room: 0 })
  })

  it('follows the keyboard on Android, with the room for all of it from the start to the end', async () => {
    const { move } = await setup('android')
    expect(await move('onStart', HEIGHT)).toEqual({ lift: 0, room: LIFT })
    expect(await move('onMove', 134)).toEqual({ lift: 100, room: LIFT })
    expect(await move('onEnd', HEIGHT)).toEqual({ lift: LIFT, room: LIFT })
    expect(await move('onStart', 0)).toEqual({ lift: LIFT, room: LIFT })
    expect(await move('onMove', 134)).toEqual({ lift: 100, room: LIFT })
    expect(await move('onEnd', 0)).toEqual({ lift: 0, room: 0 })
  })

  // The probe is not there, and Reanimated logs a warning for a view it cannot find.
  it('looks for no view on Android', async () => {
    const { move } = await setup('android')
    await move('onStart', HEIGHT)
    expect(Reanimated.measure).not.toHaveBeenCalled()
  })

  it.each(['ios', 'android'] as const)('takes a panel that is to go down with the keyboard (%s)', async os => {
    const { panel, move } = await setup(os)
    panel.height.set(LIFT)
    panel.open.set(1)
    panel.goal.set(1)
    panel.searching.set(1)
    expect((await move('onEnd', HEIGHT)).lift).toBe(LIFT + SEARCH_MODE_HEIGHT)

    panel.goal.set(0)
    await move('onStart', 0)
    // On iOS in one go, in the moment iOS animates; elsewhere the panel closes at its own pace.
    expect(panel.open.get()).toBe(os === 'ios' ? 0 : 1)
  })

  // From a screen with a search field, say. No event tells a chat of a keyboard that is up already.
  it.each(['ios', 'android'] as const)('is there from the first frame of a chat that opens over the keyboard (%s)', async os => {
    openOverKeyboard()
    const { opened } = await setup(os)
    expect(opened).toEqual({ lift: LIFT, room: LIFT })
  })

  it('goes by the events of that keyboard once there is one', async () => {
    openOverKeyboard()
    const { move } = await setup('ios')
    expect(await move('onStart', 0)).toEqual({ lift: 0, room: 0 })
  })

  // Reanimated changes nothing between a commit of React's and its mount, and iOS animates only what
  // changes as the keyboard sets out: with messages coming in, or an upload under way, the chat was
  // often at its place in one jump and the keyboard slid in after it.
  // Reanimated does not say which of two handlers of an event it calls first.
  it.each([false, true])('goes along with the keyboard on iOS when React holds its change back (the other handler first: %s)', async isOtherFirst => {
    const { move, react, handlers } = await setup('ios')
    if (isOtherFirst)
      handlers.reverse()
    react.isBusy = true
    expect(await move('onStart', HEIGHT)).toEqual({ lift: 0, room: LIFT })
    expect(await move('onMove', 134)).toEqual({ lift: 100, room: LIFT })
    expect(await move('onEnd', HEIGHT)).toEqual({ lift: LIFT, room: LIFT })
    expect(await move('onStart', 0)).toEqual({ lift: LIFT, room: LIFT })
    expect(await move('onMove', 134)).toEqual({ lift: 100, room: LIFT })
    expect(await move('onEnd', 0)).toEqual({ lift: 0, room: 0 })
  })

  // React's next commit takes along whatever waits for it, and with a reply streaming in one follows
  // within milliseconds: the chat was at the end of its way for a frame, or for good.
  it('has nothing waiting that a commit of React\'s would take along', async () => {
    const { move, react, lift } = await setup('ios')
    react.isBusy = true
    const waiting: number[] = []
    await move('onStart', HEIGHT, () => waiting.push(lift.get()))
    expect(new Set(waiting)).toEqual(new Set([0]))
  })

  it('goes along as well when React gets busy between two handlers', async () => {
    const { move, react } = await setup('ios')
    expect(await move('onStart', HEIGHT, () => {
      react.isBusy = true
    })).toEqual({ lift: 0, room: LIFT })
    expect((await move('onMove', 134)).lift).toBe(100)
  })

  it('waits for a keyboard that was said to be further on than it is', async () => {
    const { move, react } = await setup('ios')
    react.isBusy = true
    await move('onStart', HEIGHT)
    await move('onMove', 174)
    expect((await move('onMove', 160)).lift).toBe(140)
    expect((await move('onMove', 198)).lift).toBe(164)
    await move('onEnd', HEIGHT)
    await move('onStart', 0)
    await move('onMove', 160)
    expect((await move('onMove', 174)).lift).toBe(126)
  })

  it('leaves the keyboard to iOS again the next time', async () => {
    const { move, react } = await setup('ios')
    await move('onEnd', HEIGHT)
    react.isBusy = true
    await move('onStart', 0)
    react.isBusy = false
    expect((await move('onStart', HEIGHT)).lift).toBe(LIFT)
    expect((await move('onMove', 134)).lift).toBe(LIFT)
  })

  it('has the panel close at its own pace under a keyboard it goes along with', async () => {
    const paced = jest.spyOn(Reanimated, 'withTiming').mockImplementation(() => 0.8 as never)
    const { panel, move, react } = await setup('ios')
    panel.height.set(LIFT)
    panel.open.set(1)
    panel.goal.set(1)
    panel.searching.set(1)
    await move('onEnd', HEIGHT)

    panel.goal.set(0)
    react.isBusy = true
    await move('onStart', 0)
    expect(paced).toHaveBeenCalledWith(0, expect.objectContaining({ duration: expect.any(Number) }))
    expect(panel.open.get()).toBe(0.8)
  })

  it('does not look for a move of the composer where there is none to be made', async () => {
    const { panel, move } = await setup('ios')
    panel.height.set(LIFT)
    panel.open.set(1)
    panel.goal.set(1)
    await move('onEnd', HEIGHT)
    await move('onStart', 0)
    panel.open.set(0)
    // The keyboard is gone from under the panel, whatever is said of its way down.
    expect((await move('onMove', 300)).lift).toBe(0)
  })

  it('leaves a panel that stays where it is as the keyboard goes', async () => {
    const { panel, move } = await setup('ios')
    panel.height.set(LIFT)
    panel.open.set(1)
    panel.goal.set(1)
    await move('onEnd', HEIGHT)
    expect(await move('onStart', 0)).toEqual({ lift: LIFT, room: LIFT })
  })
})
