import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LayoutChangeEvent, Platform } from 'react-native'
import { reanimatedVersion, SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated'

import { IMessage } from '../Models'
import { canRowsSlide } from '../motion'
import { getMessageRowKey } from '../utils'
import { createEarlyMount } from './earlyMount'
import { CONTENT_PADDING_BOTTOM, ListState } from './listState'
import { createListCellTransition } from './listTransitions'
import { AnimatedListProps } from './types'

const LAYOUT_SETTLE_MS = 500

// What keeps the list at the newest message while it is there. A resize is not among them off the
// web: `ListFrame` holds the bottom rows through one and scrolls the list itself, and the list's own
// scroll to the end moved them a second time: on iOS as a slide, and on Android, where it ran from
// a content height that was stale while the keyboard padding went away, by as much again.
const FOLLOW_END_ON = { dataChange: true, itemLayout: true, footerLayout: true, layout: false }
// A chat that is opening is the exception: a header laid out a moment late can resize the list before
// `ListFrame` has seen its first height, and the chat opened that much short of its newest message.
// The web follows a resize at any time. It has to be said: the list takes an `on` that is there but
// undefined for "on nothing", and a sent message stayed out of sight below the last row.
const FOLLOW_END_AND_LAYOUT_ON = { ...FOLLOW_END_ON, layout: true }

// How far beyond the screen the first draw goes on the web. Legend List holds the first draw to 50 by
// itself, but not in a list that opens at its end, as a chat does: about 20 rows were built where 13
// show, and the chat appeared that much later. Above 50, because then the list draws again one frame
// after loading, by which time the full distance is back.
// iOS and Android draw the whole distance at once. Rows drawn after loading are measured above the
// newest message while the list keeps to its end, and what they are shorter than guessed was taken off
// twice there: the messages jumped for a frame, on iOS in one opening of eight, on Android in most.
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
  const [isWholeDraw, setIsWholeDraw] = useState(Platform.OS !== 'web')
  const [earlyMount] = useState(() => createEarlyMount(!listProps?.showImmediately))
  const onLoad = useCallback((info: { elapsedTimeInMs: number }) => {
    earlyMount.stop()
    setIsWholeDraw(true)
    listProps?.onLoad?.(info)
  }, [earlyMount, listProps])
  const fullDrawDistance = listProps?.drawDistance
  const drawDistance = isWholeDraw || !isOpening
    ? fullDrawDistance
    : Math.min(fullDrawDistance ?? FIRST_DRAW_DISTANCE, FIRST_DRAW_DISTANCE)
  // Not on the web: Reanimated runs no custom transition there and plays its default one instead, a slide
  // of every row at any time, the opening of the chat included.
  const listCellTransition = useMemo(
    () => Platform.OS !== 'web' && canRowsSlide(reanimatedVersion) ? createListCellTransition(isLayoutAnimated) : undefined,
    [isLayoutAnimated]
  )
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
  const headerSize = useSharedValue(0)
  const footerSize = useSharedValue(0)
  const scrolledY = useDerivedValue(() =>
    scrollOffset.value - (contentHeight.value - rowsHeight.value - footerSize.value - CONTENT_PADDING_BOTTOM))

  // Whether the whole conversation still fits the list (see `maintainScrollAtEnd` below). Either of the
  // two can change first: the keyboard makes the list of a chat that fits shorter, and gives it its
  // height back.
  const [isContentShort, setIsContentShort] = useState(true)
  const heights = useRef({ list: 0, content: 0 })
  const compareHeights = useCallback(() => {
    const { list, content } = heights.current
    // The space holding a short chat at the bottom makes its content exactly as tall as the list.
    setIsContentShort(content <= list + 1)
  }, [])

  const onLayoutList = useCallback((event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout
    listHeight.set(height)
    heights.current.list = height
    compareHeights()
    setIsListLaidOut(true)

    const onLayoutProp = listProps?.onLayout as ((event: LayoutChangeEvent) => void) | undefined
    onLayoutProp?.(event)
  }, [listHeight, listProps, compareHeights])

  const onContentSizeChange = useCallback((_width: number, height: number) => {
    // The web tells of a chat that went out of sight as one with no height. What it had still counts.
    if (Platform.OS !== 'web' || height > 0)
      contentHeight.set(height)
    heights.current.content = height
    compareHeights()
  }, [contentHeight, compareHeights])
  const onMetricsChange = useCallback((metrics: { headerSize: number, footerSize: number }) => {
    headerSize.set(metrics.headerSize)
    footerSize.set(metrics.footerSize)
  }, [headerSize, footerSize])

  // New messages keep the list at the newest one while it is there (or near), and the newest
  // message comes up from below with the scroll, as the rows above it make room. While the
  // whole conversation still fits, the follow is immediate: an animated one holds back the space
  // that keeps a short chat at the bottom until it ends, and a reply streaming in restarts it
  // every few frames, so the reply grew off screen until it was done.
  const maintainScrollAtEnd = useMemo(() => isOpening
    ? { animated: false, on: FOLLOW_END_AND_LAYOUT_ON }
    : { animated: !isContentShort, on: Platform.OS === 'web' ? FOLLOW_END_AND_LAYOUT_ON : FOLLOW_END_ON }
  , [isContentShort, isOpening])
  // An animated scroll there can stop short of the end (`useFollowEnd`). One the app has set itself, with
  // `listProps`, is the list's alone: it may leave out what the app does not want followed.
  const isFollowTakenFurther = maintainScrollAtEnd.animated && listProps?.maintainScrollAtEnd === undefined

  return {
    isListLaidOut,
    listCellTransition,
    listHeight,
    contentHeight,
    scrollOffset,
    sharedValues,
    rowsHeight,
    headerSize,
    footerSize,
    scrolledY,
    onLayoutList,
    onContentSizeChange,
    onMetricsChange,
    maintainScrollAtEnd,
    isFollowTakenFurther,
    drawDistance,
    onLoad,
    setEarlyMountView: earlyMount.setView,
    onRowCommit: earlyMount.onRowCommit,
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
