import { useCallback, useMemo, useRef } from 'react'
import { GestureResponderEvent, Keyboard, Platform, PointerEvent } from 'react-native'

import { useComposerPanels } from '../components/composerPanels'

interface Point {
  pageX: number
  pageY: number
}

const isTap = (start: Point, { nativeEvent: end }: { nativeEvent: Point }) =>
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

/**
 * The same for a browser, by its pointer: a touch there has its position on `touches` alone, and a mouse
 * makes no touches. One that scrolls the chat is cancelled, and never comes up.
 */
export function usePointerToClosePanels () {
  const composerPanels = useComposerPanels()
  const startRef = useRef<Point | null>(null)

  return useMemo(() => Platform.OS !== 'web'
    ? undefined
    : {
      onPointerDown: ({ nativeEvent }: PointerEvent) => {
        startRef.current = nativeEvent
      },
      onPointerUp: (event: PointerEvent) => {
        const start = startRef.current
        startRef.current = null
        if (start && isTap(start, event))
          composerPanels?.close()
      },
    }
  , [composerPanels])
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
