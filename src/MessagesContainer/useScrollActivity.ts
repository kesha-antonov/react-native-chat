import { useCallback, useRef } from 'react'
import { useSharedValue } from 'react-native-reanimated'

import { useScrollGatedOpacity } from './components/DayAnimated/useScrollGatedOpacity'

// A finger that stops a fling comes down with its end, or right after it.
const FLING_STOPPED_MS = 50

/**
 * Whether a finger or a fling is moving the list, from the list's drag and momentum events,
 * and the floating day header's fade that follows it.
 */
export function useScrollActivity () {
  // true while the user is actively scrolling (finger down dragging or momentum
  // running). Drives the floating day header visibility so it stays opaque for the
  // whole gesture and only fades once scrolling fully stops.
  const isScrollActive = useSharedValue(false)
  // The floating day header's fade, shared with the inline separators it stands in for.
  const floatingDayOpacity = useScrollGatedOpacity(isScrollActive)

  // The floating day header shows while a finger or momentum moves the list.
  const onScrollBeginDrag = useCallback(() => {
    isScrollActive.set(true)
  }, [isScrollActive])
  // Momentum (if any) re-asserts it within the header's fade-out delay, so a flick keeps the
  // header up.
  const dragEndedAtRef = useRef(0)
  const onScrollEndDrag = useCallback(() => {
    dragEndedAtRef.current = Date.now()
    isScrollActive.set(false)
  }, [isScrollActive])
  // When the last fling ended; in the future while it runs.
  const flingEndedAtRef = useRef(0)
  const onMomentumScrollEnd = useCallback(() => {
    flingEndedAtRef.current = Math.min(flingEndedAtRef.current, Date.now())
    isScrollActive.set(false)
  }, [isScrollActive])

  // Only a fling's momentum counts: the list's own scrolls (opening at the newest message,
  // following a new one) start momentum on Android without ever ending it, which left the
  // header up for good.
  const onMomentumScrollBegin = useCallback(() => {
    if (Date.now() - dragEndedAtRef.current < 300) {
      flingEndedAtRef.current = Infinity
      isScrollActive.set(true)
    }
  }, [isScrollActive])
  const isFlung = useCallback(() => Date.now() - flingEndedAtRef.current < FLING_STOPPED_MS, [])

  return {
    isScrollActive,
    floatingDayOpacity,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    isFlung,
  }
}
