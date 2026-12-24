/** The list counts as at its end within this. */
const END_SLOP = 1
/** Not having moved for this long, two frames, is standing still. */
const STILL_MS = 30
/** How long the list is left to set out for its end by itself once its content has grown. */
const LIST_TURN_MS = 100
/** A move of this many times `reach` within a frame, half the list's height, is a skip. */
const SKIP = 5
/** A list that does not move for this long, however far it is sent, has no further to go. */
const STUCK_MS = 100
/** How fast it closes in on the end (1/s): a line of text takes about 200 ms, and never passes it. */
const PACE = 22
/** The first frame's length, and the most any later one counts for: a pause is not a leap. */
const FRAME_MS = 16
const MAX_FRAME_MS = 50

export interface FollowState {
  /** Where the list and its end were when last looked at, and when each last changed. */
  offset: number
  end: number
  movedAt: number
  resizedAt: number
  isFollowing: boolean
  /** The list has set out for its end and not got there yet. */
  isUnderway: boolean
  /** The rest of the way is being made here: where the list has been sent, how fast (pt/s) and when. */
  isRunning: boolean
  sentTo: number
  speed: number
  sentAt: number
  /** An end the list turned out not to reach. */
  unreachable: number | null
}

export interface FollowLook {
  now: number
  /** The list's scroll offset, and the one that shows its newest message. */
  offset: number
  end: number
  /** The list goes to its end by itself, or stays there (`ListState.isFollowingEnd`). */
  isFollowing: boolean
  /** The keyboard is scrolling the list. */
  isHeldOff: boolean
  /** From further than this a scroll that is not the list's own ends its following. */
  reach: number
}

export const INITIAL_FOLLOW: FollowState = {
  offset: 0,
  end: 0,
  movedAt: 0,
  resizedAt: 0,
  isFollowing: false,
  isUnderway: false,
  isRunning: false,
  sentTo: 0,
  speed: 0,
  sentAt: 0,
  unreachable: null,
}

/** A frame's worth of closing in on `end`: a spring that does not overshoot, whatever the frame's length. */
function closeIn (from: number, speed: number, end: number, ms: number) {
  'worklet'
  const seconds = ms / 1000
  const left = from - end
  const pull = speed + PACE * left
  const decay = Math.exp(-PACE * seconds)
  return {
    offset: end + (left + pull * seconds) * decay,
    speed: (speed - PACE * pull * seconds) * decay,
  }
}

/**
 * Whether the list has to be taken to its newest message from here, and where to in this frame.
 *
 * The list goes there with the platform's animated scroll, to where its end is when it sets out. The
 * end moves meanwhile: a reply streams in, a second message arrives, the sent message's row turns out
 * taller than guessed. The list stopped short of it, and the engine looked again only after it had
 * stood still for half a second: a reply streaming in faster than a line in 300 ms grew out of sight
 * and came up five lines at a time. So a list left standing on its way is taken the rest of it here,
 * towards wherever the end is by now.
 *
 * Called once a frame while `isWatching`, and when anything in the look changes.
 */
export function followEnd (state: FollowState, { now, offset, end, isFollowing, isHeldOff, reach }: FollowLook) {
  'worklet'
  const hasMoved = Math.abs(offset - state.offset) > 0.01
  const hasResized = Math.abs(end - state.end) > 0.01
  const left = end - offset
  const next: FollowState = {
    ...state,
    offset,
    end,
    movedAt: hasMoved ? now : state.movedAt,
    resizedAt: hasResized ? now : state.resizedAt,
    isFollowing,
    isRunning: false,
  }
  const rest = (isUnderway: boolean, isWatching: boolean) =>
    ({ state: { ...next, isUnderway }, scrollTo: null as number | null, isWatching })

  if (!isFollowing)
    return rest(false, false)
  // Waited out: the list may have been on its way, and still has to get there.
  if (isHeldOff)
    return rest(state.isUnderway, false)

  const run = (from: number, speed: number, ms: number) => {
    const step = closeIn(from, speed, end, ms)
    const hasArrived = Math.abs(end - step.offset) < END_SLOP / 2
    const sentTo = hasArrived ? end : step.offset
    return {
      state: { ...next, isUnderway: !hasArrived, isRunning: !hasArrived, sentTo, speed: step.speed, sentAt: now },
      scrollTo: sentTo as number | null,
      isWatching: !hasArrived,
    }
  }

  if (state.isRunning) {
    // Android moves the list a frame after it is told to, so it can be anywhere between the last
    // place seen and the one it was sent to. Anywhere else someone else has moved it: the user, or
    // the engine with a scroll of its own.
    const isMovedByOthers = offset < Math.min(state.offset, state.sentTo) - END_SLOP ||
      offset > Math.max(state.offset, state.sentTo) + END_SLOP
    if (isMovedByOthers)
      return rest(true, true)
    if (now - next.movedAt >= STUCK_MS && Math.abs(state.sentTo - offset) > END_SLOP)
      return { ...rest(false, false), state: { ...next, isUnderway: false, unreachable: end } }
    return run(state.sentTo, state.speed, Math.min(MAX_FRAME_MS, now - state.sentAt))
  }

  if (left <= END_SLOP || (state.unreachable != null && Math.abs(end - state.unreachable) < END_SLOP))
    return rest(false, false)
  // Only a move made while following counts: near the end the list takes up following again after
  // the user has scrolled there, and has to stay where they left it. Nor does a skip: the scroll of
  // what is left of the way starts a few frames after it.
  const isSkip = Math.abs(offset - state.offset) > reach * SKIP
  const isUnderway = state.isUnderway || (hasMoved && state.isFollowing && !isSkip)
  if (isUnderway)
    return now - next.movedAt >= STILL_MS ? run(offset, 0, FRAME_MS) : rest(true, true)
  // The end moved while the list was at rest: the engine answers that with a scroll of its own. Not if
  // it happened as the last scroll was arriving, which the engine then still waits for.
  const isEngineToGo = next.resizedAt > next.movedAt && left <= reach
  if (isEngineToGo && now - next.resizedAt >= LIST_TURN_MS)
    return run(offset, 0, FRAME_MS)
  return rest(false, isEngineToGo)
}
