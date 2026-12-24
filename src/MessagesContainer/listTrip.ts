/** Up to this far, in heights of the list, its own drawing distance has the rows ready. */
const NEARBY = 0.25
/** Up to this far it scrolls all the way, unless this much of it is rows it has not drawn yet. */
const SCROLLED_THROUGH = 2.5
const DRAWN_ON_THE_WAY = 1.25
/** From further away it scrolls this last stretch. */
const LAST_STRETCH = 0.75

export interface TripLook {
  /** Where the list is and where it is going, counted from the top of its first row. */
  from: number
  target: number
  /** The list's own height. */
  viewport: number
  count: number
  positionAtIndex: (index: number) => number | undefined
  /** A row's height once it has been drawn. */
  sizeAtIndex: (index: number) => number | undefined
}

export interface Trip {
  /**
   * How far above the target (below it, if negative) the list goes on from, having skipped what is
   * before that. `null` when it scrolls all the way.
   */
  stretch: number | null
  /** The rows that have to be drawn before it sets out. `null` when there is nothing to wait for. */
  rows: [first: number, last: number] | null
}

const AT_ONCE: Trip = { stretch: null, rows: null }

/** The last row that starts at or above `y`. */
function rowAt (y: number, { count, positionAtIndex }: TripLook) {
  let low = 0
  let high = count - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if ((positionAtIndex(middle) ?? Infinity) <= y)
      low = middle
    else
      high = middle - 1
  }
  return low
}

/**
 * How the list gets to a row far away: the newest message, or one that was quoted.
 *
 * The platform's animated scroll takes 0.3 s whatever the distance. Past a couple of hundred
 * messages, none of the rows in between could be drawn in time, and the list went by blank. And
 * where it stops is worked out from the heights of the rows on the way: over ones not drawn yet,
 * from a guess. So the rows at the other end are drawn first, and a list far away skips to just
 * before them and scrolls the last stretch.
 */
export function planTrip (look: TripLook): Trip {
  const { from, target, viewport, count, positionAtIndex, sizeAtIndex } = look
  const distance = Math.abs(target - from)
  if (count === 0 || viewport <= 0 || positionAtIndex(0) == null || !(distance > viewport * NEARBY))
    return AT_ONCE

  let firstNew = rowAt(Math.min(from, target), look)
  let lastNew = rowAt(Math.max(from, target) + viewport, look)
  while (firstNew <= lastNew && sizeAtIndex(firstNew) != null)
    firstNew += 1
  while (lastNew >= firstNew && sizeAtIndex(lastNew) != null)
    lastNew -= 1
  const hasNew = firstNew <= lastNew
  const newHeight = hasNew ? (positionAtIndex(lastNew) ?? 0) - (positionAtIndex(firstNew) ?? 0) : 0

  if (distance <= viewport * SCROLLED_THROUGH && newHeight <= viewport * DRAWN_ON_THE_WAY)
    return hasNew ? { stretch: null, rows: [firstNew, lastNew] } : AT_ONCE

  const stretch = (target > from ? 1 : -1) * viewport * LAST_STRETCH
  return {
    stretch,
    // One to spare at either end: the heights are still guesses.
    rows: [
      Math.max(0, rowAt(Math.min(target, target - stretch), look) - 1),
      Math.min(count - 1, rowAt(Math.max(target, target - stretch) + viewport, look) + 1),
    ],
  }
}
