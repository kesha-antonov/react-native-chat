import { RefObject, useLayoutEffect, useRef } from 'react'
import { Platform } from 'react-native'

import { IMessage } from '../Models'
import { getMessageRowKey } from '../utils'
import { isScrollingToMessage } from './scrollToMessageKey'
import { AnimatedList } from './types'

/**
 * Keeps the rows on screen in place when an earlier page lands with the list at rest.
 *
 * The prepended messages change the row that was the oldest one loaded: if they are from its day,
 * it loses the date separator that is part of it, and its grouping can change too. The new rows
 * come in with estimated heights and are measured afterwards. Legend List keeps the first row on
 * screen in place, which is that row or a new one peeking out above it, so either change moved
 * every row below it.
 *
 * The row right after it is held in place instead: it does not change, and everything that does
 * is above the anchor, where Legend List makes up for any change in height. The hold ends with the
 * next scroll, the user's or one asked of the list.
 *
 * Not while the chat scrolls to a message (a quote, the now-playing bar): Legend List leaves the
 * hold aside until that scroll is over, and would then take the list back to where the page landed.
 *
 * Not on the web either. The list has just scrolled by the height of the new rows, and until the
 * browser reports that scroll it still reads its old offset: the hold was measured from there, and
 * the report, taken for the user's scroll, ended it at once. With the hold gone wrong the list no
 * longer made up for the new rows' measured heights; left alone it does.
 */
export function useHoldRowsOnPrepend<TMessage extends IMessage> (
  forwardRef: RefObject<AnimatedList | null> | undefined,
  // Oldest first, as the list renders it.
  orderedData: TMessage[]
) {
  const previousDataRef = useRef(orderedData)

  // After the list has taken the new data (its own layout effect runs first) and before the row
  // that was the oldest one re-renders with its new neighbour, once this commit is done.
  useLayoutEffect(() => {
    const previousData = previousDataRef.current
    previousDataRef.current = orderedData
    if (Platform.OS === 'web' || previousData === orderedData || previousData.length < 2)
      return

    const oldestKey = getMessageRowKey(previousData[0])
    const oldestIndex = orderedData.findIndex(message => getMessageRowKey(message) === oldestKey)
    if (oldestIndex <= 0)
      return
    const nextKey = getMessageRowKey(previousData[1])
    const next = orderedData[oldestIndex + 1]
    if (!next || getMessageRowKey(next) !== nextKey)
      return

    // Only while that row is still on screen (`start`, the first row with any part on screen, is
    // already worked out for the new data). Scrolled past it, the row the list keeps is below it
    // and nothing on screen moves.
    const list = forwardRef?.current
    const state = list?.getState()
    if (!list || isScrollingToMessage(list) || !state || state.start == null || state.start < 0 || state.start > oldestIndex || state.isFollowingEnd)
      return

    list.anchorVisibleContent({ key: nextKey })
  }, [forwardRef, orderedData])
}
