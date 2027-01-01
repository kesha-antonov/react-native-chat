import { RefObject, useCallback, useMemo, useRef } from 'react'
import { GestureResponderEvent, Platform } from 'react-native'

import { ListState } from './listState'
import { AnimatedList } from './types'

/** A finger that moves less than this is a tap: browsers do not scroll by it either. */
const TAP_SLOP = 10

/** The event as React hands it over: the browser's own is in `nativeEvent`. */
interface WebEvent {
  currentTarget: unknown
  target: unknown
}
interface WheelEvent extends WebEvent {
  nativeEvent: { deltaY: number, ctrlKey: boolean }
}

/** The menu of a message is a portal: React hands its events up to the list, which it is not in. */
const isOnList = ({ currentTarget, target }: WebEvent) =>
  (currentTarget as { contains: (node: unknown) => boolean }).contains(target)

/**
 * Tells the list, on the web, that the user is scrolling away from the newest message.
 *
 * On iOS and Android its scroll view says when a drag begins, and the list leaves its end alone until
 * the drag and its momentum are over. React Native Web's never says it. The list sees the offset go
 * down and stops following, but, as far as it knows nobody is dragging: still near its end, it takes
 * up following again with that same scroll. The next row to be measured then took the list back to
 * the newest message, with the finger still on it.
 */
export function useLeaveEnd (
  forwardRef: RefObject<AnimatedList | null> | undefined,
  listState: () => ListState | undefined
) {
  const touchRef = useRef({ start: 0, last: 0 })

  const leaveEnd = useCallback(() => {
    const state = listState()
    // A chat that fits has nowhere to go: it stays at its newest message.
    if (state?.isFollowingEnd && state.contentLength > state.scrollLength + 1)
      forwardRef?.current?.cancelScroll()
  }, [forwardRef, listState])

  return useMemo(() => Platform.OS !== 'web'
    ? undefined
    : {
      onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
        const { touches: [{ pageY }, second] } = nativeEvent
        touchRef.current = { start: pageY, last: second ? Infinity : pageY }
      },
      onTouchMove: (event: GestureResponderEvent) => {
        // The browser's own event: it has the position on its touches alone.
        const { touches } = event.nativeEvent
        const touch = touchRef.current
        // Two fingers zoom the page. The one that is left starts from where it is.
        if (touches.length > 1) {
          touch.last = Infinity
          return
        }
        const { pageY } = touches[0]
        // Down the screen is up the chat. A finger that turns around starts from there.
        if (pageY < touch.last)
          touch.start = pageY
        else if (pageY > touch.last && pageY - touch.start >= TAP_SLOP && isOnList(event))
          leaveEnd()
        touch.last = pageY
      },
      onWheel: (event: WheelEvent) => {
        const { deltaY, ctrlKey } = event.nativeEvent
        // With Ctrl, or a pinch on a trackpad, the wheel zooms.
        if (deltaY < 0 && !ctrlKey && isOnList(event))
          leaveEnd()
      },
    }
  , [leaveEnd])
}
