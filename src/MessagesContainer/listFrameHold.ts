/** A height change, or a distance left to scroll, smaller than this is rounding. */
export const MIN_CHANGE = 0.5


interface FrameChange {
  /** The height the frame goes to, and the one it had. */
  space: number
  frameHeight: number
  /** The list's scroll offset and its content's height (0 before it is known). */
  scroll: number
  contentHeight: number
  /** How far the keyboard lifts the list's content: it scrolls that much past the content. */
  lift: number
  isAndroid: boolean
}

/**
 * Where the list has to scroll to keep its bottom rows in place once its frame has changed
 * height, and how far that is from where it will be: 0 when there is nothing to scroll.
 */
export function planHold ({ space, frameHeight, scroll, contentHeight, lift, isAndroid }: FrameChange) {
  'worklet'
  const growth = space - frameHeight
  // A conversation shorter than the list does not scroll: the list keeps it at the bottom.
  const reach = contentHeight > 0 ? Math.max(0, contentHeight + lift - space) : scroll - growth
  // A shorter frame scrolls on by the full change: the content height can be stale while the
  // keyboard padding goes away (Android reports it smaller for a moment), and the scroll view
  // stops at its real end by itself.
  const isShort = contentHeight > 0 && contentHeight + lift <= space
  const until = growth < 0
    ? (isShort ? scroll : scroll - growth)
    : Math.min(reach, Math.max(0, scroll - growth))
  // Android pulls a list that grew past its end back to the new end by itself, with the layout.
  const pulled = isAndroid && growth > 0 ? Math.min(0, reach - scroll) : 0
  const distance = until - scroll - pulled
  return { until, distance: Math.abs(distance) < MIN_CHANGE ? 0 : distance }
}

/**
 * How far a held frame is still moved once the list is at `scroll`: the hold gives way by as much
 * as the list has scrolled towards `until`, whoever scrolled it. 0 when it has arrived.
 */
export function holdShift (held: number, until: number, scroll: number) {
  'worklet'
  const left = until - scroll
  if (held > 0)
    return left < MIN_CHANGE ? 0 : -Math.min(held, left)
  return left > -MIN_CHANGE ? 0 : -Math.max(held, left)
}

/**
 * Whether a frame that gets shorter keeps its height for now. Its top part then sits clipped under
 * whatever grew above the chat, and nothing has to scroll: the rows there can still be scrolled
 * into view, as the list goes on past them. A scroll made to shrink it raced the list's own offset
 * adjustments on Android (#37), and left the rows a message or two off, or the newest messages
 * behind the input. The frame shrinks only where the clip would hide content for good: at the very
 * top of the conversation, or for one shorter than the list.
 */
export function shouldKeepTallFrame ({ space, frameHeight, scroll, contentHeight, lift }: Omit<FrameChange, 'isAndroid'>) {
  'worklet'
  if (space >= frameHeight || contentHeight <= 0)
    return false
  // A conversation shorter than the new frame does not scroll: it shrinks at once.
  if (contentHeight + lift <= space)
    return false
  // Scrolled to within the clipped part of the top, the first rows could not be reached.
  return scroll >= frameHeight - space
}
