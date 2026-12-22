import { NEWEST_SLOP } from './listState'

/** What the scroll-to-bottom button is worked out from. */
export interface PageDownState {
  isShown: boolean
  /** It came up from scrolling, rather than from a jump to a quoted message. */
  isShownByScroll: boolean
  /** How far the list has gone towards the newest message (or away, below 0) since the last change. */
  travel: number
  /** How far the list is from the newest message. */
  distance: number
}

/**
 * The button after the list has moved to `distance` from the newest message. It hides once that is
 * reached; it comes up after scrolling back towards it by `offset`, and goes again after scrolling
 * away by as much if scrolling is what brought it up.
 *
 * `isResized`: the distance changed because the content did, not because the list scrolled. That is
 * no travel, but it can bring the newest message into reach, and no scroll follows to say so: a chat
 * scrolls to its end while its rows still have estimated heights, and the content then settles.
 */
export function pageDownAfterMove (state: PageDownState, distance: number, isResized: boolean, offset: number): PageDownState {
  'worklet'
  const delta = distance - state.distance
  const next = { ...state, distance }
  if (distance <= NEWEST_SLOP)
    return delta <= 0 ? { distance, travel: 0, isShown: false, isShownByScroll: false } : next
  if (isResized)
    return next
  if (delta < 0 && !state.isShown) {
    const travel = state.travel - delta
    return travel > offset ? { distance, travel: 0, isShown: true, isShownByScroll: true } : { ...next, travel }
  }
  if (delta > 0 && state.isShown && state.isShownByScroll) {
    const travel = state.travel - delta
    return travel < -offset ? { distance, travel: 0, isShown: false, isShownByScroll: false } : { ...next, travel }
  }
  return next
}
