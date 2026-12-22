import { useEffect, useMemo, useState } from 'react'
import { SharedValue } from 'react-native-reanimated'

import { IMessage } from '../Models'
import { getMessageRowKey, isSameDay, localDayKey } from '../utils'
import { ListState } from './listState'
import { DaysPositions } from './types'

interface DaysPositionsOptions<TMessage extends IMessage> {
  messages: TMessage[]
  isInverted: boolean
  isListLaidOut: boolean
  isDayAnimationEnabled: boolean
  listState: () => ListState | undefined
  daysPositions: SharedValue<DaysPositions>
}

interface DayStart {
  id: string
  time: number
}

const areSameDayStarts = (a: DayStart[], b: DayStart[]) =>
  a.length === b.length && a.every((start, i) => start.id === b[i].id && Object.is(start.time, b[i].time))

/** Feeds `daysPositions`, the floating day header's map of where each day starts. */
export function useDaysPositions<TMessage extends IMessage> ({
  messages,
  isInverted,
  isListLaidOut,
  isDayAnimationEnabled,
  listState,
  daysPositions,
}: DaysPositionsOptions<TMessage>) {
  // Where each day's opening message sits, for the floating day header: the list reports a
  // row's position whenever it changes, so only the rows that open a day are followed, and
  // their moves reach the UI thread once a frame.
  const currentDayStarts = useMemo(() => {
    const starts: DayStart[] = []
    for (let i = 0; i < messages.length; i++) {
      const previous = isInverted ? messages[i + 1] : messages[i - 1]
      if (!previous || !isSameDay(messages[i], previous))
        starts.push({ id: getMessageRowKey(messages[i]), time: new Date(messages[i].createdAt ?? 0).getTime() })
    }
    return starts
  }, [messages, isInverted])

  // Kept while the days are the same: a streamed token would otherwise drop and add back the
  // listener of every day in the history, once a frame.
  const [dayStarts, setDayStarts] = useState(currentDayStarts)
  if (dayStarts !== currentDayStarts && !areSameDayStarts(dayStarts, currentDayStarts))
    setDayStarts(currentDayStarts)

  useEffect(() => {
    const state = isListLaidOut && isDayAnimationEnabled ? listState() : undefined
    if (!state)
      return

    let pending: Record<string, DaysPositions[string]> | null = null
    let frame: number | null = null
    const flush = () => {
      frame = null
      const batch = pending
      pending = null
      if (batch)
        daysPositions.modify(value => {
          'worklet'

          for (const key in batch)
            value[key] = batch[key]
          return value
        })
    }

    const initial: DaysPositions = {}
    const unsubscribes = dayStarts.map(({ id, time }) => {
      const entry = (y: number): DaysPositions[string] => ({
        x: 0,
        width: 0,
        y,
        height: state.sizes.get(id) ?? 0,
        createdAt: time,
        dayKey: localDayKey(time),
      })
      const y = state.positionByKey(id)
      if (y != null)
        initial[id] = entry(y)
      return state.listenToPosition(id, position => {
        if (pending == null)
          pending = {}
        pending[id] = entry(position)
        if (frame == null)
          frame = requestAnimationFrame(flush)
      })
    })
    // The days this list shows now, replacing any that went with a deleted or earlier message.
    daysPositions.set(initial)

    return () => {
      unsubscribes.forEach(unsubscribe => unsubscribe())
      if (frame != null)
        cancelAnimationFrame(frame)
    }
  }, [dayStarts, isListLaidOut, isDayAnimationEnabled, listState, daysPositions])
}
