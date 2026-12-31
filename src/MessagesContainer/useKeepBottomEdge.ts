import { RefObject, useCallback } from 'react'
import { LayoutChangeEvent } from 'react-native'
import { SharedValue } from 'react-native-reanimated'

import { ListState } from './listState'
import { AnimatedList } from './types'

interface Options {
  forwardRef: RefObject<AnimatedList | null> | undefined
  /** Raised before each scroll this makes, so the scroll-to-bottom button does not count it. */
  isScrollAdjusting: SharedValue<boolean>
  listHeight: SharedValue<number>
  contentHeight: SharedValue<number>
  onLayoutList: (event: LayoutChangeEvent) => void
}

/**
 * The web's way of keeping the rows at the list's bottom edge in place when the list's height
 * changes - a reply bar opening over the composer, the composer growing a line - as an inverted
 * list did: the list scrolls from the top, and a list that got shorter kept its top rows and hid
 * the ones above the composer. Returns the list's `onLayout`, wrapping the metrics' own.
 *
 * On iOS and Android `ListFrame` does this without a scroll from JS, which came a frame late.
 */
export function useKeepBottomEdge ({ forwardRef, isScrollAdjusting, listHeight, contentHeight, onLayoutList }: Options) {
  const keepBottomEdge = useCallback((shrunkBy: number) => {
    const list = forwardRef?.current
    const state = list?.getState() as unknown as ListState | undefined
    if (!list || !state || Math.abs(shrunkBy) < 0.5)
      return
    // The state already has the new length. A list that grew at the end has had its offset pulled
    // back to the new end by Android itself, so taking the growth off again left it short.
    const maxOffset = Math.max(0, state.contentLength - state.scrollLength)
    if (shrunkBy < 0 && Math.abs(state.scroll - maxOffset) < 1)
      return
    // A message sent from a composer of several lines comes in as the composer goes back to one.
    // `contentHeight` does not count it yet, and is 0 in a chat that was out of sight until now.
    const previousLength = contentHeight.get()
    if (shrunkBy < 0 && previousLength > 0 && state.contentLength > previousLength + 1) {
      // At the end the browser has pulled the offset back to where the end was, and the engine took
      // that for the user scrolling away: nothing goes on to the message any more.
      if (state.scroll > previousLength - state.scrollLength - 1) {
        void list.scrollToEnd({ animated: true })
        return
      }
      // From further up, the scroll to it is under way, and one of ours would end it.
      if (state.isFollowingEnd)
        return
    }
    isScrollAdjusting.set(true)
    list.scrollToOffset({ offset: Math.min(maxOffset, Math.max(0, state.scroll + shrunkBy)), animated: false })
  }, [forwardRef, isScrollAdjusting, contentHeight])

  return useCallback((event: LayoutChangeEvent) => {
    const previousHeight = listHeight.get()
    onLayoutList(event)
    const height = event.nativeEvent.layout.height
    if (previousHeight > 0 && height !== previousHeight)
      keepBottomEdge(previousHeight - height)
  }, [listHeight, onLayoutList, keepBottomEdge])
}
