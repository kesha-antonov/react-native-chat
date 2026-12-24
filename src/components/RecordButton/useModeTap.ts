import { useEffect, useLayoutEffect, useRef } from 'react'
import { GestureResponderEvent } from 'react-native'
import { useTapGesture } from 'react-native-gesture-handler'
import { runOnJS } from 'react-native-reanimated'

import { recordingHaptic } from '../recordingFeedback'
import { HOLD_DELAY_MS, TAP_MAX_MS, TOUCH_EVENTS_WAIT_MS } from './constants'

/**
 * The tap that switches voice and video.
 *
 * The recognizer tells a tap from a hold with a timer. A busy main thread hands it a whole hold at
 * once, the press and the release together, and it reports a tap. React Native's touch events carry
 * the hardware's times, so they have the last word: a press that was really held switches nothing.
 */
export function useModeTap (onTap?: () => void) {
  'use no memo'

  const onTapRef = useRef(onTap)
  useLayoutEffect(() => {
    onTapRef.current = onTap
  })

  const pressRef = useRef({ startedAt: 0, heldFor: 0 })
  // Runs from the recognizer's tap until the touch events have told how long the press was.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const decide = () => {
    if (timerRef.current === null)
      return

    clearTimeout(timerRef.current)
    timerRef.current = null
    if (pressRef.current.heldFor > TAP_MAX_MS)
      return

    recordingHaptic()
    onTapRef.current?.()
  }

  const jsTap = () => {
    if (timerRef.current !== null)
      clearTimeout(timerRef.current)
    timerRef.current = setTimeout(decide, TOUCH_EVENTS_WAIT_MS)
  }

  useEffect(() => () => {
    if (timerRef.current !== null)
      clearTimeout(timerRef.current)
  }, [])

  const tapGesture = useTapGesture({
    testID: 'record-tap',
    enabled: !!onTap,
    maxDuration: HOLD_DELAY_MS,
    onDeactivate: () => {
      'worklet'
      runOnJS(jsTap)()
    },
  })

  const onTouchStart = ({ nativeEvent }: GestureResponderEvent) => {
    pressRef.current = { startedAt: nativeEvent.timestamp, heldFor: 0 }
  }
  const onTouchEnd = ({ nativeEvent }: GestureResponderEvent) => {
    pressRef.current.heldFor = nativeEvent.timestamp - pressRef.current.startedAt
    decide()
  }

  return { tapGesture, touchHandlers: { onTouchStart, onTouchEnd, onTouchCancel: onTouchEnd } }
}
