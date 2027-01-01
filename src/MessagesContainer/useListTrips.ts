import { RefCallback, RefObject, useCallback, useEffect, useMemo, useState } from 'react'
import { Platform } from 'react-native'
import { SharedValue } from 'react-native-reanimated'

import { KeyboardLift } from '../components/keyboardLift'
import { IMessage } from '../Models'
import { getMessageRowKey } from '../utils'
import { leaveEndToLift } from './liftedEndScroll'
import { Trip } from './listTrip'
import { createListTrips } from './listTrips'
import { keepRoomQuiet } from './roomReports'
import { AnimatedList, AnimatedListProps } from './types'
import { fitWebScroll } from './webScroll'

type TripProps<TMessage extends IMessage> =
  Pick<AnimatedListProps<TMessage>, 'alwaysRender' | 'maintainVisibleContentPosition'>

interface Options<TMessage extends IMessage> {
  forwardRef: RefObject<AnimatedList | null> | undefined
  /** The app's own rows to keep drawn, and how it has the list keep its rows in place. */
  listProps: Partial<TripProps<TMessage>> | undefined
  /** The top edge of the list's frame in the space it has (`useFrameGeometry`). */
  frameTop: SharedValue<number>
  /** The room the list has at its end while it is scrolled up with the composer (`planListLift`). */
  room: SharedValue<number>
  scrollOffset: SharedValue<number>
  /** What lifts the chat, if anything can. */
  keyboardLift: Pick<KeyboardLift, 'lift' | 'target'> | null
  /** The list's data, oldest first. */
  rows: TMessage[]
}

interface ListTrips<TMessage extends IMessage> extends TripProps<TMessage> {
  listRef: RefCallback<AnimatedList>
  /** Ends a trip that has not set out yet. */
  callOffTrip: () => void
}

const setRef = (ref: RefObject<AnimatedList | null> | undefined, list: AnimatedList | null) => {
  if (ref)
    ref.current = list
}

/**
 * Gives the list's ref with its long scrolls made as trips (`createListTrips`), for the chat and
 * the app alike, and the rows the list has to keep drawn for one. The web's list scrolls by itself.
 *
 * On its way to the newest message the list does not keep its rows in place. It would go by the row
 * it scrolls to: a message that arrived became that row, and everything on screen stepped back by how
 * much shorter it was than the one before, which also ended the platform's scroll. The rows on screen
 * stay where they are anyway, unless an earlier page lands above them.
 */
export function useListTrips<TMessage extends IMessage> ({
  forwardRef,
  listProps,
  frameTop,
  room,
  scrollOffset,
  keyboardLift,
  rows: [firstRow],
}: Options<TMessage>): ListTrips<TMessage> {
  const alwaysRender = listProps?.alwaysRender
  const [rows, setRows] = useState<Trip['rows']>(null)
  const [wayToEnd, setWayToEnd] = useState<IMessage | null>(null)
  const [trips] = useState(() => createListTrips({
    keepRows: setRows,
    onWayToEnd: setWayToEnd,
    getHiddenTop: () => -frameTop.get(),
  }))
  useEffect(() => trips.callOff, [trips])

  const lift = keyboardLift?.lift
  const target = keyboardLift?.target
  const listRef = useCallback((list: AnimatedList | null) => {
    if (!list || Platform.OS === 'web') {
      if (list)
        fitWebScroll(list)
      setRef(forwardRef, list)
      return
    }
    keepRoomQuiet(list, room)
    if (Platform.OS === 'android' && lift && target)
      leaveEndToLift(list, { scrollOffset, lift, target })
    setRef(forwardRef, trips.wrap(list))
  }, [forwardRef, room, scrollOffset, lift, target, trips])

  const drawnRows = useMemo(() => {
    if (!rows)
      return alwaysRender
    const [first, last] = rows
    const indices = Array.from({ length: last - first + 1 }, (_, index) => first + index)
    return { ...alwaysRender, indices: [...alwaysRender?.indices ?? [], ...indices] }
  }, [rows, alwaysRender])

  const isOnWayToEnd = !!wayToEnd && !!firstRow && getMessageRowKey(wayToEnd) === getMessageRowKey(firstRow)

  return {
    listRef,
    alwaysRender: drawnRows,
    maintainVisibleContentPosition: !isOnWayToEnd && (listProps?.maintainVisibleContentPosition ?? true),
    callOffTrip: trips.callOff,
  }
}
