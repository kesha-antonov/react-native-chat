/** A lift that has not changed for this long has come to rest. */
const REST_MS = 100
/** The list tells its offset in whole pixels: closer than this it is the one it was sent to. */
const SAME_OFFSET = 1
/** How many offsets back the list may still be when it is heard of. */
const KNOWN_OFFSETS = 4

export interface LiftScroll {
  /** Where the list would be with nothing lifting it. */
  rest: number
  /** Where it was sent, latest first, and where it was heard to be before that. */
  known: number[]
  /** When it was last sent somewhere. */
  sentAt: number
  /** How far down it has gone by itself on the way, which can be beyond the end last heard of. */
  furthest: number
}

export const INITIAL_LIFT_SCROLL: LiftScroll = { rest: 0, known: [], sentAt: 0, furthest: 0 }

interface LiftChange {
  now: number
  /** The list's offset as last heard, which can be a frame or two late. */
  offset: number
  /** The lift until now, and the new one. */
  from: number
  to: number
  contentHeight: number
  listHeight: number
}

/**
 * Where to scroll the list when what lifts the chat changes, so the rows go up and down with the
 * composer. The way there takes many changes, a frame apart, and the list is heard of late: each is
 * counted from where it all started, not from the offset last heard. An offset the list was never
 * sent to is a move of its own, the user's or a correction for rows that came out taller than
 * guessed, and is kept. The list goes with such a correction at once, while the messages' new height is
 * heard of some frames later: stopped at the old end, the newest message ended up behind the composer.
 */
export const planLiftScroll = (state: LiftScroll, { now, offset, from, to, contentHeight, listHeight }: LiftChange) => {
  'worklet'

  const isUnderWay = now - state.sentAt < REST_MS
  const isKnown = isUnderWay && state.known.some(known => Math.abs(known - offset) <= SAME_OFFSET)
  let rest = offset - from
  if (isUnderWay)
    rest = isKnown ? state.rest : state.rest + offset - state.known[0]
  const isOwnMove = isUnderWay && !isKnown
  const furthest = isOwnMove ? Math.max(state.furthest, rest) : isUnderWay ? state.furthest : 0
  const end = Math.max(contentHeight - listHeight, furthest) + to
  const target = Math.max(0, Math.min(rest + to, end))
  const known = isKnown ? [target, ...state.known] : [target, offset]
  return {
    offset: target,
    state: { rest, known: known.slice(0, KNOWN_OFFSETS), sentAt: now, furthest },
  }
}

interface Shrink {
  /** The messages' height before and now. */
  before: number
  after: number
  offset: number
  listHeight: number
  /** The room at the list's end. */
  room: number
}

/**
 * Android: where to put a list that was at its end as rows above came out shorter than guessed; `null`
 * for one that is where it belongs. The platform stops it at the new end, and React Native, which
 * keeps the rows in place, then takes what they are shorter off that again.
 */
export const endAfterShrink = ({ before, after, offset, listHeight, room }: Shrink) => {
  'worklet'

  const by = before - after
  const end = after - listHeight + room
  return by > SAME_OFFSET && end >= by && Math.abs(end - by - offset) <= SAME_OFFSET ? end : null
}

interface Stir {
  now: number
  offset: number
  lift: number
  /** The least the list can be scrolled by. */
  pixel: number
}

/**
 * Android: a scroll by a pixel for a lifted list as the keyboard is about to go, `null` for any other.
 *
 * Android draws a scrolled list with the next frame's animations. The keyboard's place is told after
 * those, so the rows set out a frame after the composer. Scrolled before that, the list is drawn again
 * in the first frame. Not before the keyboard comes: there it changes nothing, and the scroll can have
 * the engine measure one more row, which sends the list to its end with an animation of its own.
 */
export const stirBeforeClosing = ({ now, offset, lift, pixel }: Stir) => {
  'worklet'

  if (lift <= 0 || offset < pixel)
    return null
  const state: LiftScroll = { rest: offset - lift, known: [offset - pixel, offset], sentAt: now, furthest: 0 }
  return { offset: offset - pixel, state }
}
