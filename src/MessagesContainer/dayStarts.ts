import { changedRange } from '../changedRange'
import { IMessage } from '../Models'
import { getMessageRowKey, isSameDay } from '../utils'

/** A message that opens a day. */
export interface DayStart {
  id: string
  time: number
}

const areSame = (a: DayStart[], b: DayStart[]) =>
  a.length === b.length && a.every((start, i) => start.id === b[i].id && Object.is(start.time, b[i].time))

/**
 * Finds the messages that open a day, in the order of `messages`. The dates of a history that has
 * not changed are not read again, and the result keeps its identity while the days are the same.
 */
export function createDayStartFinder () {
  let last: IMessage[] | undefined
  let lastIsInverted: boolean | undefined
  let starts: DayStart[] = []
  // Where each of `starts` is in `last`.
  let positions: number[] = []

  return (messages: IMessage[], isInverted: boolean): DayStart[] => {
    let from = 0
    let to = messages.length
    const nextStarts: DayStart[] = []
    const nextPositions: number[] = []
    let tail = starts.length
    let shift = 0
    if (last && lastIsInverted === isInverted) {
      const { start, previousEnd, nextEnd } = changedRange(last, messages)
      // A message next to a changed one may open a day now, or no longer.
      from = Math.max(0, start - 1)
      to = Math.min(messages.length, nextEnd + 1)
      shift = nextEnd - previousEnd
      let i = 0
      for (; i < starts.length && positions[i] < from; i++) {
        nextStarts.push(starts[i])
        nextPositions.push(positions[i])
      }
      while (i < starts.length && positions[i] + shift < to)
        i++
      tail = i
    }
    for (let i = from; i < to; i++) {
      const previous = isInverted ? messages[i + 1] : messages[i - 1]
      if (!previous || !isSameDay(messages[i], previous)) {
        nextStarts.push({ id: getMessageRowKey(messages[i]), time: new Date(messages[i].createdAt ?? 0).getTime() })
        nextPositions.push(i)
      }
    }
    for (let i = tail; i < starts.length; i++) {
      nextStarts.push(starts[i])
      nextPositions.push(positions[i] + shift)
    }

    last = messages.slice()
    lastIsInverted = isInverted
    positions = nextPositions
    if (!areSame(starts, nextStarts))
      starts = nextStarts
    return starts
  }
}
