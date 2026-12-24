import { useEffect, useRef } from 'react'
import {
  Easing,
  WithTimingConfig,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

// The field's parts leave as a take starts and come back after it. Leaving, over 150ms and all
// fading, the emoji button scales to nothing, the attach button shrinks to half while it slides 30
// towards the record button, and the text slides 20 the same way. Coming back, the icons grow in
// over 150ms and the text fades in over 200ms: 200 and 150ms after a send, 700 and 300ms after a
// cancel.
const LEAVE = { duration: 150, easing: Easing.out(Easing.quad) }
const TEXT_RETURN = { duration: 200 }
const ATTACH_SHIFT = 30
const TEXT_SHIFT = 20
const RETURN_DELAYS = {
  send: { icons: 200, text: 150 },
  cancel: { icons: 700, text: 300 },
}

// A part's way out and back, one step each: it does not come back the way it left.
const IN_PLACE = 0
const AWAY = 1
const BACK = 2

const shownAt = (step: number) => {
  'worklet'
  return Math.abs(AWAY - step)
}

const comeBack = (delay: number, config: WithTimingConfig) => withSequence(
  // After a take let go at once the part is still on its way out, and finishes that first.
  withTiming(AWAY, { ...LEAVE, duration: Math.min(LEAVE.duration, delay) }),
  withDelay(Math.max(0, delay - LEAVE.duration), withTiming(BACK, config)),
  withTiming(IN_PLACE, { duration: 0 })
)

interface UseFieldAwayOptions {
  isShown: boolean
  /** How and when the last take ended. */
  lastExit: { reason: 'send' | 'cancel', at: number }
  isRTL: boolean
}

/**
 * Moves the field's parts out of sight for a take and back after it. The field itself stays
 * mounted under the bar: taken away, it took the focus and the keyboard with it, and the composer
 * dropped from under the finger that held the record button.
 */
export function useFieldAway ({ isShown, lastExit, isRTL }: UseFieldAwayOptions) {
  const icons = useSharedValue(isShown ? IN_PLACE : AWAY)
  const text = useSharedValue(isShown ? IN_PLACE : AWAY)

  const wasShownRef = useRef(isShown)
  useEffect(() => {
    if (wasShownRef.current === isShown)
      return

    wasShownRef.current = isShown
    if (!isShown) {
      icons.set(withTiming(AWAY, LEAVE))
      text.set(withTiming(AWAY, LEAVE))
      return
    }

    // A cancel has usually spent most of its delay on the lingering bar already.
    const passed = Date.now() - lastExit.at
    const delays = RETURN_DELAYS[lastExit.reason]
    icons.set(comeBack(Math.max(0, delays.icons - passed), LEAVE))
    text.set(comeBack(Math.max(0, delays.text - passed), TEXT_RETURN))
  }, [isShown, lastExit, icons, text])

  const side = isRTL ? -1 : 1
  // After a send the attach button grows back in its place, after a cancel it slides there.
  const isSlidingBack = lastExit.reason === 'cancel'

  const emojiAwayStyle = useAnimatedStyle(() => {
    const shown = shownAt(icons.value)
    return { opacity: shown, transform: [{ scale: shown }] }
  })
  const attachAwayStyle = useAnimatedStyle(() => {
    const shown = shownAt(icons.value)
    const shift = icons.value <= AWAY || isSlidingBack ? side * ATTACH_SHIFT * (1 - shown) : 0
    return { opacity: shown, transform: [{ translateX: shift }, { scale: 0.5 + 0.5 * shown }] }
  })
  const textAwayStyle = useAnimatedStyle(() => {
    const shown = shownAt(text.value)
    const shift = text.value <= AWAY ? side * TEXT_SHIFT * (1 - shown) : 0
    return { opacity: shown, transform: [{ translateX: shift }] }
  })
  return { emojiAwayStyle, attachAwayStyle, textAwayStyle }
}
