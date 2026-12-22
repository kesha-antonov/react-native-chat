import { useCallback, useEffect, useRef } from 'react'
import { runOnJS, SharedValue, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated'
import { DAY_DEBUG } from './debug'

// The floating date fades in over 150ms while scrolling and out over 150ms after
// 1000ms of idle.
const FADE_IN_DURATION = 150
const FADE_OUT_DURATION = 150
const FADE_OUT_DELAY = 1000

// Opacity (0..1) that follows the scroll gesture: the floating date
// header is hidden at rest, fades in fast when scrolling starts, stays fully opaque
// for the whole gesture (drag + momentum, including slow drags and short pauses),
// and fades out a short delay after scrolling fully stops. Driven by the
// `isScrollActive` flag (begin/end drag + momentum) rather than per-scroll-delta
// idle timers, so a pause mid-drag doesn't flicker it out and back in.
export function useScrollGatedOpacity (isScrollActive: SharedValue<boolean>) {
  const opacity = useSharedValue(0)
  const fadeOutTimeoutId = useRef<ReturnType<typeof setTimeout>>(undefined)

  const fadeOut = useCallback(() => {
    // Scrolling again: the UI thread cannot cancel this timer, its `clearTimeout` only knows
    // the timers set there.
    if (isScrollActive.get())
      return

    opacity.set(withTiming(0, { duration: FADE_OUT_DURATION * DAY_DEBUG.timeScale }))
  }, [opacity, isScrollActive])

  const scheduleFadeOut = useCallback(() => {
    clearTimeout(fadeOutTimeoutId.current)

    fadeOutTimeoutId.current = setTimeout(fadeOut, FADE_OUT_DELAY * DAY_DEBUG.timeScale)
  }, [fadeOut])

  useEffect(() => () => clearTimeout(fadeOutTimeoutId.current), [])

  useAnimatedReaction(
    () => isScrollActive.value,
    (active, prevActive) => {
      if (active === prevActive)
        return

      if (active) 
        opacity.set(withTiming(1, { duration: FADE_IN_DURATION * DAY_DEBUG.timeScale }))
      else 
        runOnJS(scheduleFadeOut)()
      
    })

  return opacity
}
