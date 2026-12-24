/** A height change, or a distance left to scroll, smaller than this is rounding. */
export const MIN_CHANGE = 0.5
/** What moves the list has settled once it has not changed for this long. */
const SETTLE_MS = 250

interface ListContents {
  /** The rows' total height, 0 before they are measured. */
  rows: number
  header: number
  footer: number
  /** The padding of the list's content, at both ends. */
  padding: number
}

/**
 * The height the list's content takes, without the space that holds a short conversation at the
 * bottom. `Infinity`, for as much as there is, before the rows are measured.
 */
export function neededHeight ({ rows, header, footer, padding }: ListContents) {
  'worklet'
  return rows <= 0 ? Infinity : header + rows + footer + padding
}

interface FrameSpace {
  /** The height there is, and the one the frame has. */
  space: number
  frameHeight: number
  /** The height the rows need (`neededHeight`), scrolled up with the composer. */
  needed: number
}

/**
 * The height a frame takes in a new space: no more of it than its rows need, and none while they
 * fit both. A conversation shorter than the list stands at its bottom on a spacer, which the list
 * can only size in JavaScript once it is laid out: the rows of a frame that grew by more than they
 * need stood too high until then, for a frame or two. What a frame leaves out, or keeps clipped, is
 * the blank above the first row.
 */
export function planFrameHeight ({ space, frameHeight, needed }: FrameSpace) {
  'worklet'
  if (space < frameHeight)
    return needed > space ? space : frameHeight
  return Math.max(frameHeight, Math.min(space, needed))
}

interface FrameInSpace {
  /** The frame's own height, 0 before it has one, and the height there is, 0 before it is known. */
  frameHeight: number
  available: number
  /** How far the frame is moved up. */
  up: number
  /** The list has no rows, or they start at its top. */
  isFromTop: boolean
}

/**
 * Where the frame is: on the bottom of the space, or as much above it as it is moved up. Until it has a
 * height it fills the space, or what the composer leaves of it, for an empty state to have its middle there
 * and for rows that start at its top.
 *
 * It is moved by its layout, not with a transform: iOS 26 blurs a list under a navigation bar, from the
 * list's top edge down to the bar, and does not hear of a transform. A list laid out while it was up took
 * a blur as tall as the lift down with it, and the upper half of the chat stayed white.
 */
export function framePlace ({ frameHeight, available, up, isFromTop }: FrameInSpace) {
  'worklet'
  const isFilling = frameHeight === 0 && (isFromTop || available > 0)
  return isFilling
    ? { top: 0, bottom: up, height: 'auto' as const }
    : { top: 'auto' as const, bottom: up, height: frameHeight || '100%' as const }
}

interface HeaderSurroundings {
  /** The frame's top edge, counted from the top of what is on screen: above it below 0. */
  frameTop: number
  frameHeight: number
  /** The height the rows need, header included (`neededHeight`). */
  needed: number
}

/**
 * How far down the list's header ("Load earlier") is moved. It is at the very top of the list, above the
 * blank of a short conversation, and so goes out of sight with a frame that reaches above the screen:
 * it is held at the top of the screen, until the first row gets to it.
 */
export function headerShift ({ frameTop, frameHeight, needed }: HeaderSurroundings) {
  'worklet'
  return Math.max(0, Math.min(-frameTop, frameHeight - needed))
}

interface FrameChange {
  /** The height the frame goes to, and the one it had. */
  space: number
  frameHeight: number
  /** The list's scroll offset and its content's height (0 before it is known). */
  scroll: number
  contentHeight: number
  /** How far the list is scrolled up with the composer: it goes that much past its content. */
  lift: number
  /** How much more than the composer the list is raised by (`planListLift`), which ends with this. */
  extra?: number
  isAndroid: boolean
}

/**
 * Where the list has to scroll to keep its bottom rows in place once its frame has changed
 * height, and how far that is from where it will be: 0 when there is nothing to scroll.
 */
export function planHold ({ space, frameHeight, scroll, contentHeight, lift, extra = 0, isAndroid }: FrameChange) {
  'worklet'
  // The rows go up by as much as the frame grows, and down by as much as the list is raised less.
  const growth = space - frameHeight - extra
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

interface FrameSurroundings {
  now: number
  /** The keyboard, or a panel in its place, is on its way, or a finger drags it. */
  isLiftUnderWay: boolean
  /** When the keyboard's lift, the list's offset and the height its rows need last changed. */
  liftChangedAt: number
  scrollChangedAt: number
  neededChangedAt: number
  /** The frame takes the height of its rows, not of its space. */
  isForRows: boolean
  /** When the space got shorter in an opening chat (`planOpeningChange`); 0 in an open one. */
  openingChangeAt: number
}

/**
 * Whether a frame has to wait with a new height. The keyboard and the panels in its place scroll the
 * list to offsets of their own, and a fling or the list's animated scroll to the newest message
 * runs over a scroll made for the frame. One made for its rows waits for them: a reply coming in
 * would have it grow line by line. And a chat that is opening is still being put together by React,
 * whose commits hold back the one that lets the rows go once the list has scrolled: they stood too
 * high until then. They are where they belong meanwhile, their top ones behind the header.
 */
export function isFrameBusy ({ now, isLiftUnderWay, liftChangedAt, scrollChangedAt, neededChangedAt, isForRows, openingChangeAt }: FrameSurroundings) {
  'worklet'
  const lastChange = Math.max(liftChangedAt, scrollChangedAt, openingChangeAt, isForRows ? neededChangedAt : 0)
  return isLiftUnderWay || now - lastChange < SETTLE_MS
}

/** A chat is opening for this long after its frame's first layout. */
export const OPENING_MS = 1000

interface OpeningChange extends FrameChange {
  /** How long after the frame's first layout the new space was seen. */
  sinceOpened: number
}

/**
 * What a frame does about a space that got shorter while the chat was opening. A navigation header
 * laid out a moment after the chat takes its height off the top of it: in every other chat opened
 * from a link, some 130 ms in. Kept tall the way a later change is, the frame stayed a header
 * taller than its space for as long as the chat was open. A conversation scrolled to its top
 * stopped with its first rows behind the header until the list had been still for a moment, and
 * a row scrolled to the list's top edge landed behind it.
 *
 * - `follow`: the frame takes the new height there and then, and the list keeps its offset. For a
 *   list that is not at its end: it opened at a row that belongs at its top edge (the unread
 *   separator), or has yet to lay its content out and scroll to where it opens
 * - `hold`: the frame takes it as any shorter frame does, its bottom rows held where they are and
 *   a scroll after them, once the chat has opened (`isFrameBusy`), and is not kept tall. For a list
 *   at its end, on iOS
 * - `usual`: the chat is open, or the space grew. And a list at its end on Android: the scroll that
 *   replaces the hold races the list's own there (#37, `shouldKeepTallFrame`), and showed every row
 *   a header higher for a frame
 */
export function planOpeningChange ({ sinceOpened, space, frameHeight, scroll, contentHeight, lift, isAndroid }: OpeningChange) {
  'worklet'
  if (sinceOpened >= OPENING_MS || space >= frameHeight)
    return 'usual'
  const isAtEnd = contentHeight > 0 && scroll >= Math.max(0, contentHeight + lift - frameHeight) - 1
  if (!isAtEnd)
    return 'follow'
  return isAndroid ? 'usual' : 'hold'
}
