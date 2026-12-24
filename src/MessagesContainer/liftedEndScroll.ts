import { SharedValue } from 'react-native-reanimated'

import { AnimatedList } from './types'

interface LiftValues {
  scrollOffset: SharedValue<number>
  /** How far the chat is lifted, and how far it is going to be (`KeyboardLift`). */
  lift: SharedValue<number>
  target: SharedValue<number>
}

interface Scroll {
  y?: number
  animated?: boolean
}

/** Less than this is no way to go. */
const MIN_WAY = 1
/** Rows that come out shorter than guessed bring the end this much nearer at most. */
const MAX_SHRINK = 100

/**
 * Android: while the keyboard, or a panel in its place, scrolls the list, drops the list's own animated
 * scroll to where that is taking it.
 *
 * As the first of those scrolls has one more row measured, the engine sends the list to its end. The
 * platform animates that for 250 ms, a frame at a time in turn with ours, and the rows strayed up to 75
 * from the composer. A scroll that goes further, to a new message, is let through. The engine asks again
 * after half a second should the list not be there by then.
 */
export function leaveEndToLift (list: AnimatedList, { scrollOffset, lift, target }: LiftValues) {
  const scroller = list.getNativeScrollRef?.() as { scrollTo?: (scroll: Scroll) => void } | null | undefined
  const scrollTo = scroller?.scrollTo
  if (!scroller || !scrollTo)
    return

  scroller.scrollTo = scroll => {
    const way = target.get() - lift.get()
    if (scroll?.animated && scroll.y != null && Math.abs(way) >= MIN_WAY) {
      const further = scroll.y - (scrollOffset.get() + way)
      if (further <= MIN_WAY && further >= -MAX_SHRINK)
        return
    }
    scrollTo.call(scroller, scroll)
  }
}
