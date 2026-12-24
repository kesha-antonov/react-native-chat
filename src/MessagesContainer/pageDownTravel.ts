import { NEWEST_SLOP } from './listState'

/** What the scroll-to-bottom button is worked out from. */
export interface PageDownState {
  isShown: boolean
  /** It came up from scrolling, rather than from a jump to a quoted message. */
  isShownByScroll: boolean
  /** A quote was tapped at the newest message: once the list has left that, the button is the way back. */
  isReturnDue: boolean
  /** How far the list has gone towards the newest message (or away, below 0) since the last change. */
  travel: number
  /** How far the list is from the newest message. */
  distance: number
}

/**
 * How far the list is from the newest message. `lift` is the room the keyboard, or a panel in its
 * place, takes at the bottom of the list: the list makes up for it with as much padding below its
 * content, so its end is that much further down. Left out, the button went a keyboard short of the
 * newest message, and a quote tapped there with the keyboard open never brought it up.
 *
 * An offset above the top of the content is the list pulled past its start: it springs back by
 * itself, which is no scrolling towards the newest message, and brought the button up.
 */
export function distanceFromNewest (contentHeight: number, listHeight: number, offset: number, lift: number) {
  'worklet'
  return Math.max(0, contentHeight + lift - listHeight - Math.max(0, offset))
}

/** The sizes the distance to the newest message is made of, next to the scroll offset. */
export interface ListSizes {
  contentHeight: number
  listHeight: number
  lift: number
}

/**
 * Whether the distance to the newest message can have changed with no scrolling. The keyboard is one
 * reason: the list scrolls back with it as it closes, but not past the start of the history, where
 * more messages come into sight below instead. Taken for scrolling, that brought the button up.
 */
export function isListResized (before: ListSizes, now: ListSizes) {
  'worklet'
  return now.contentHeight !== before.contentHeight || now.listHeight !== before.listHeight || now.lift !== before.lift
}

/** Where the list has got to since the button was last looked at. */
export interface PageDownMove {
  /** How far it is from the newest message now. */
  distance: number
  /**
   * The distance changed with the content, the list or the keyboard, not because it was scrolled. That
   * is no travel, but it can bring the newest message into reach, and no scroll follows to say so: a
   * chat scrolls to its end while its rows still have estimated heights, and the content then settles.
   */
  isResized: boolean
  /**
   * The list goes to its newest message by itself: the button was pressed, a message was sent from up
   * in the history, or a tall one arrived. Taken for the user scrolling there, that brought the
   * button up on the way, to go again at the end of it.
   */
  isFollowingEnd: boolean
}

/**
 * The button after a move. It hides once the newest message is reached; it comes up after scrolling
 * back towards it by `offset`, and goes again after scrolling away by as much if scrolling is what
 * brought it up. For a tapped quote it comes up as the list sets out: a quoted message in sight of the
 * newest one takes the list nowhere.
 */
export function pageDownAfterMove (state: PageDownState, { distance, isResized, isFollowingEnd }: PageDownMove, offset: number): PageDownState {
  'worklet'
  const delta = distance - state.distance
  const next = { ...state, distance }
  if (distance <= NEWEST_SLOP)
    return { ...next, travel: 0, isShown: false, isShownByScroll: false }
  if (isResized || isFollowingEnd)
    return next
  if (state.isReturnDue)
    return { ...next, travel: 0, isShown: true, isShownByScroll: false, isReturnDue: false }
  if (delta < 0 && !state.isShown) {
    const travel = state.travel - delta
    return travel > offset ? { ...next, travel: 0, isShown: true, isShownByScroll: true } : { ...next, travel }
  }
  if (delta > 0 && state.isShown && state.isShownByScroll) {
    const travel = state.travel - delta
    return travel < -offset ? { ...next, travel: 0, isShown: false, isShownByScroll: false } : { ...next, travel }
  }
  return next
}
