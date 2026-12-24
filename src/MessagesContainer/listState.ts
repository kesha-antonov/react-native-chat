import { RefObject, useCallback, useEffect } from 'react'
import { useSharedValue } from 'react-native-reanimated'

import { AnimatedList } from './types'

/** The parts of Legend List's state the container reads. */
export interface ListState {
  positionByKey: (key: string) => number | undefined
  listenToPosition: (key: string, callback: (position: number) => void) => () => void
  listen: {
    (type: 'totalSize', callback: (value: number) => void): () => void
    (type: 'isFollowingEnd', callback: (value: boolean) => void): () => void
  }
  sizes: Map<string, number>
  /** The list goes to its end by itself, or stays there. The user scrolling away ends it. */
  isFollowingEnd: boolean
  isAtEnd: boolean
  isNearEnd: boolean
  scroll: number
  /** The scrollable content's length, and the list's own (its viewport). */
  contentLength: number
  scrollLength: number
}

/** The bottom padding of the list's content (`styles.messagesContainer`). */
export const CONTENT_PADDING_BOTTOM = 10

/** The list counts as at the newest message within 5pt. */
export const NEWEST_SLOP = 5

/** Reads Legend List's state through the list's ref, or `undefined` before it mounts. */
export function useListState (forwardRef: RefObject<AnimatedList | null> | undefined) {
  return useCallback((): ListState | undefined =>
    (forwardRef?.current as unknown as { getState?: () => ListState } | null)?.getState?.()
  , [forwardRef])
}

/** `isFollowingEnd` for the UI thread. */
export function useFollowingEnd (isListLaidOut: boolean, listState: () => ListState | undefined) {
  const isFollowingEnd = useSharedValue(false)
  useEffect(() => {
    const state = isListLaidOut ? listState() : undefined
    if (!state)
      return
    isFollowingEnd.set(state.isFollowingEnd)
    return state.listen('isFollowingEnd', value => {
      isFollowingEnd.set(value)
    })
  }, [isListLaidOut, listState, isFollowingEnd])
  return isFollowingEnd
}
