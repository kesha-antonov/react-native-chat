import { useCallback, useRef } from 'react'
import { GestureResponderEvent, Keyboard } from 'react-native'

import { useComposerPanels } from '../components/composerPanels'

const isTap = (start: GestureResponderEvent['nativeEvent'], { nativeEvent: end }: GestureResponderEvent) =>
  Math.abs(end.pageX - start.pageX) + Math.abs(end.pageY - start.pageY) < 10

/** Touch handlers for the list's wrapper: a tap on the chat (not a scroll) closes the emoji keyboard. */
export function useTapToClosePanels () {
  // A tap on the chat (not a scroll) closes the emoji keyboard.
  const composerPanels = useComposerPanels()
  const touchStartRef = useRef<GestureResponderEvent['nativeEvent'] | null>(null)
  const onListTouchStart = useCallback((event: GestureResponderEvent) => {
    touchStartRef.current = event.nativeEvent
  }, [])
  const onListTouchEnd = useCallback((event: GestureResponderEvent) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start && isTap(start, event))
      composerPanels?.close()
  }, [composerPanels])

  return { onListTouchStart, onListTouchEnd }
}

interface TapToCloseKeyboardOptions {
  isEnabled: boolean
  /** Whether a fling was moving the list until just now: a tap only stops it. */
  isFlung: () => boolean
}

/**
 * Touch handlers for the list itself, which holds the touches that no message has taken: a tap closes
 * the keyboard. React Native sees to that only when the list has not moved while the finger was down,
 * and one that keeps up with a reply being written moves all the time.
 */
export function useTapToCloseKeyboard ({ isEnabled, isFlung }: TapToCloseKeyboardOptions) {
  const touchStartRef = useRef<GestureResponderEvent['nativeEvent'] | null>(null)
  const onResponderGrant = useCallback((event: GestureResponderEvent) => {
    touchStartRef.current = isEnabled && !isFlung() ? event.nativeEvent : null
  }, [isEnabled, isFlung])
  const onResponderRelease = useCallback((event: GestureResponderEvent) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    if (start && isTap(start, event))
      Keyboard.dismiss()
  }, [])

  return { onResponderGrant, onResponderRelease }
}
