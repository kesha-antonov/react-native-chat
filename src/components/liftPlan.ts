/** A lift this close to where it is going has arrived. */
const ARRIVED = 0.5

interface LiftRoom {
  /** The room the list has at its end now. */
  room: number
  /** How far the chat is lifted, and how far it will be. */
  lift: number
  target: number
}

/**
 * The room the list keeps at its end for what covers it there: the whole of it before the list is
 * lifted, as Android scrolls no further than there is room for, and until it has come back down.
 * A keyboard dragged down by a finger is on its way nowhere yet, and the room stays as it was.
 */
export const roomForLift = ({ room, lift, target }: LiftRoom) => {
  'worklet'

  return Math.abs(lift - target) < ARRIVED ? target : Math.max(room, lift, target)
}

interface HeldBack {
  /** Where a view was on the screen before it was moved, and where it is now. */
  before?: number
  after?: number
  /** How far it was moved. */
  by: number
}

/** Whether a move has not got to the screen. */
export const isHeldBack = ({ before, after, by }: HeldBack) => {
  'worklet'

  return before != null && after != null && Math.abs(by) >= ARRIVED && Math.abs(before - after) < ARRIVED
}

/**
 * How high the keyboard has come on its way from `last` to `target`, by the `next` that is reported
 * of it. The first reports can be a step ahead of it: the chat waits there rather than turn back.
 */
export const furtherOn = (last: number, next: number, target: number) => {
  'worklet'

  return target > last ? Math.max(last, next) : Math.min(last, next)
}

/** While searching, the panel's search row and two rows of results stay above the system keyboard. */
export const SEARCH_MODE_HEIGHT = 50 + 2 * 48 + 6

interface PanelLift {
  /** 0 closed, 1 open. */
  open: number
  /** How far the open panel lifts the composer. */
  height: number
  isSearching: boolean
  /** How far the system keyboard lifts it by now. */
  keyboard: number
}

/**
 * The lift the emoji panel asks for: as a keyboard of its height would lift the composer, and while
 * searching at least its search rows on top of the system keyboard. The panel keeps its height until
 * the keyboard is that far up, and has it again as the keyboard leaves.
 */
export const panelLift = ({ open, height, isSearching, keyboard }: PanelLift) => {
  'worklet'

  const own = open * height
  return isSearching && open > 0 ? Math.max(own, keyboard + SEARCH_MODE_HEIGHT * open) : own
}

interface EndedSearch {
  /** How far the panel is open, 0 to 1. */
  open: number
  /** How far the system keyboard is up, 0 to 1: on iOS at once where it is on its way to. */
  progress: number
  isKeyboardMoving: boolean
}

/** Whether the panel's search rows can go: they stay on top of the keyboard as it leaves, or as the panel closes under it. */
export const isSearchOver = ({ open, progress, isKeyboardMoving }: EndedSearch) => {
  'worklet'

  return open === 0 || (progress === 0 && !isKeyboardMoving)
}
