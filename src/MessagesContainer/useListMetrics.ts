import { useCallback, useEffect, useMemo, useState } from 'react'
import { LayoutChangeEvent, Platform } from 'react-native'
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated'

import { IMessage } from '../Models'
import { getMessageRowKey } from '../utils'
import { CONTENT_PADDING_BOTTOM, ListState } from './listState'
import { createListCellTransition } from './listTransitions'
import { AnimatedListProps } from './types'

const LAYOUT_SETTLE_MS = 500

// What keeps the list at the newest message while it is there. A resize is not among them off the
// web: `ListFrame` holds the bottom rows through one and scrolls the list itself, and the list's own
// scroll to the end moved them a second time: on iOS as a slide, and on Android, where it ran from
// a content height that was stale while the keyboard padding went away, by as much again.
const FOLLOW_END_ON = Platform.OS === 'web'
  ? undefined
  : { dataChange: true, itemLayout: true, footerLayout: true, layout: false }
// A chat that is opening is the exception: a header laid out a moment late can resize the list before
// `ListFrame` has seen its first height, and the chat opened that much short of its newest message.
const FOLLOW_END_WHILE_OPENING_ON = FOLLOW_END_ON && { ...FOLLOW_END_ON, layout: true }

// How far beyond the screen the first draw goes. Legend List holds the first draw to 50 by itself, but
// not in a list that opens at its end, as a chat does: about 20 rows were built where 13 show, and
// the chat appeared that much later. Above 50, because then the list draws again one frame after
// loading, by which time the full distance is back.
const FIRST_DRAW_DISTANCE = 51

/**
 * The list's size and scroll position as shared values, and the layout and content-size
 * handlers that keep them current.
 */
export function useListMetrics<TMessage extends IMessage> (listProps: AnimatedListProps<TMessage> | undefined) {
  const [isListLaidOut, setIsListLaidOut] = useState(false)
  // Rows slide when they move, but not while the list first lays itself out: it places rows at
  // an estimated height and moves them once they are measured, and on Android those corrections
  // played as messages sliding in each time a chat opened. A chat should open with everything
  // already in place, as Telegram's does, so the slide starts once the first layout has settled.
  const isLayoutAnimated = useSharedValue(false)
  const [isOpening, setIsOpening] = useState(true)
  const [isLoaded, setIsLoaded] = useState(false)
  const onLoad = useCallback((info: { elapsedTimeInMs: number }) => {
    setIsLoaded(true)
    listProps?.onLoad?.(info)
  }, [listProps])
  const fullDrawDistance = listProps?.drawDistance
  const drawDistance = isLoaded || !isOpening
    ? fullDrawDistance
    : Math.min(fullDrawDistance ?? FIRST_DRAW_DISTANCE, FIRST_DRAW_DISTANCE)
  const listCellTransition = useMemo(() => createListCellTransition(isLayoutAnimated), [isLayoutAnimated])
  useEffect(() => {
    if (!isListLaidOut)
      return
    const timer = setTimeout(() => {
      isLayoutAnimated.set(true)
      setIsOpening(false)
    }, LAYOUT_SETTLE_MS)
    return () => clearTimeout(timer)
  }, [isListLaidOut, isLayoutAnimated])

  const listHeight = useSharedValue(0)
  const contentHeight = useSharedValue(0)
  // The list's scroll offset, from the top, kept on the UI thread by the list itself.
  const scrollOffset = useSharedValue(0)
  const sharedValues = useMemo(() => ({ scrollOffset }), [scrollOffset])
  // Rows' positions count from the first row; the scroll offset counts from the very top, above
  // the list's header ("Load earlier") and, in a conversation shorter than the list, the space
  // that holds it at the bottom. The rows end where the content does, less the footer and the
  // bottom padding, so the offset in the rows' terms is measured from there. The day header, the
  // inline separators and the gradient bubbles read it.
  const rowsHeight = useSharedValue(0)
  const footerSize = useSharedValue(0)
  const scrolledY = useDerivedValue(() =>
    scrollOffset.value - (contentHeight.value - rowsHeight.value - footerSize.value - CONTENT_PADDING_BOTTOM))

  const onLayoutList = useCallback((event: LayoutChangeEvent) => {
    listHeight.set(event.nativeEvent.layout.height)
    setIsListLaidOut(true)

    const onLayoutProp = listProps?.onLayout as ((event: LayoutChangeEvent) => void) | undefined
    onLayoutProp?.(event)
  }, [listHeight, listProps])

  // Whether the whole conversation still fits the list (see `maintainScrollAtEnd` below).
  const [isContentShort, setIsContentShort] = useState(true)
  const onContentSizeChange = useCallback((_width: number, height: number) => {
    contentHeight.set(height)
    // The space holding a short chat at the bottom makes its content exactly as tall as the list.
    const isShort = height <= listHeight.get() + 1
    setIsContentShort(previous => previous === isShort ? previous : isShort)
  }, [contentHeight, listHeight])
  const onMetricsChange = useCallback((metrics: { footerSize: number }) => {
    footerSize.set(metrics.footerSize)
  }, [footerSize])

  // New messages keep the list at the newest one while it is there (or near), and the newest
  // message comes up from below with the scroll, as the rows above it make room. While the
  // whole conversation still fits, the follow is immediate: an animated one holds back the space
  // that keeps a short chat at the bottom until it ends, and a reply streaming in restarts it
  // every few frames, so the reply grew off screen until it was done.
  const maintainScrollAtEnd = useMemo(() => isOpening
    ? { animated: false, on: FOLLOW_END_WHILE_OPENING_ON }
    : { animated: !isContentShort, on: FOLLOW_END_ON }
  , [isContentShort, isOpening])

  return {
    isListLaidOut,
    listCellTransition,
    listHeight,
    contentHeight,
    scrollOffset,
    sharedValues,
    rowsHeight,
    scrolledY,
    onLayoutList,
    onContentSizeChange,
    onMetricsChange,
    maintainScrollAtEnd,
    drawDistance,
    onLoad,
  }
}

/** Keeps `rowsHeight` at the rows' total height, which `scrolledY` measures from. */
export function useRowsHeight (
  isListLaidOut: boolean,
  listState: () => ListState | undefined,
  rowsHeight: SharedValue<number>,
  orderedData: IMessage[]
) {
  useEffect(() => {
    const state = isListLaidOut ? listState() : undefined
    if (!state)
      return
    // The listener only hears changes. On iOS the rows' height has usually settled before this
    // subscribes, so it never fired and the height stayed 0 - putting every gradient bubble a
    // content height off, all of them the gradient's last colour. Start from the last row's end.
    const lastMessage = orderedData[orderedData.length - 1]
    if (lastMessage) {
      const lastId = getMessageRowKey(lastMessage)
      const position = state.positionByKey(lastId)
      if (position != null)
        rowsHeight.set(position + (state.sizes.get(lastId) ?? 0))
    }
    return state.listen('totalSize', size => {
      rowsHeight.set(size)
    })
  }, [isListLaidOut, listState, rowsHeight, orderedData])
}
