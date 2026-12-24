import { MIN_CHANGE } from './listFrameHold'

/** How the list goes up with the composer: moved as a whole, or scrolled. */
export interface ListLift {
  /** How far it is moved up as a whole, with its frame, and how much of that is more than the composer is. */
  raise: number
  extra: number
  /** How far it is scrolled up, and the room it has at its end for that. */
  lift: number
  room: number
  /** Which of the two it is until the chat is back down; `null` there. */
  isRaised: boolean | null
  /** A finger drags the keyboard down. */
  isDragged: boolean
}

export const LIST_AT_REST: ListLift = { raise: 0, extra: 0, lift: 0, room: 0, isRaised: null, isDragged: false }

const isSame = (a: ListLift, b: ListLift) => {
  'worklet'

  return a.raise === b.raise &&
    a.extra === b.extra &&
    a.lift === b.lift &&
    a.room === b.room &&
    a.isRaised === b.isRaised &&
    a.isDragged === b.isDragged
}

interface LiftChange {
  /** How far the composer is lifted, and the room to be made for what is under it. */
  lift: number
  room: number
  /** The height the rows take, `Infinity` before they are measured, and the height there is for them. */
  needed: number
  available: number
  /** The height of the list's frame (`ListFrame`), and the list's scroll offset. */
  frameHeight: number
  offset: number
  isTopAligned: boolean
  /** A finger drags the keyboard down, and the list with it. */
  isDragged: boolean
}

/**
 * How far to raise a list that would be raised by `wanted`: with no blank space above its first row,
 * other than that of a chat that fits what there is, nor between its last row and the composer. Its
 * frame has the height left by an open keyboard for a moment after that is gone, and can be scrolled as
 * if it were still there.
 */
const raiseWithinRows = (wanted: number, { lift, needed, available, frameHeight, offset }: LiftChange) => {
  'worklet'

  // With no rows, or none that are measured, there is nothing to go by but the frame.
  const content = needed < Infinity ? Math.max(needed, frameHeight) : frameHeight
  const blank = Math.max(0, available - lift - content)
  const toTop = available - frameHeight - Math.max(0, offset) - blank
  const toComposer = content + lift - frameHeight - offset
  return Math.min(Math.max(wanted, toTop), toComposer)
}

/**
 * Splits the lift between moving the list as a whole and scrolling it.
 *
 * A conversation with blank space above it goes up as a whole. It has nothing to scroll: the list
 * keeps it at the bottom with a spacer, worked out in JavaScript and with the room at the end counted
 * in, so with room made for a lift the rows jumped to their place some frames after the composer had
 * set out for it, and on the way back stayed up and dropped. Moved, it needs no room. Neither do rows
 * that are not measured yet, as in a chat that opens over a keyboard, nor an empty list.
 *
 * One that fills the list is scrolled. So are rows known to start at the top, which only have to
 * make way once the composer gets to them.
 *
 * It is settled as the lift sets out, and stays so while messages come and go: the two have the rows
 * at the same place, but the list with different offsets. A raised list has to have its frame back at
 * the height it needs as well.
 */
export const planListLift = (last: ListLift, change: LiftChange): ListLift => {
  'worklet'

  const { lift, room, needed, available, frameHeight, isTopAligned, isDragged } = change
  const isDown = lift <= 0 && room <= 0
  if (isDown && !last.isRaised)
    return LIST_AT_REST

  const isMeasured = available > 0 && needed < Infinity
  // The frame has a new height only once all is still, and what it leaves blank is there until then.
  const isFull = needed >= Math.max(available, frameHeight)
  const isRaised = last.isRaised ?? !(isMeasured && (isTopAligned || isFull))
  let next: ListLift = { raise: 0, extra: 0, lift, room, isRaised, isDragged }
  if (isRaised) {
    // The finger scrolls the rows, and the list stays where it is for that: raised less by as much as
    // the composer goes down, they ran ahead of the finger. So it does as the keyboard is let go of,
    // to go on from where the finger has left it.
    const wanted = isDragged || last.isDragged ? last.raise : lift + last.extra
    const over = raiseWithinRows(wanted, change) - lift
    const extra = over < MIN_CHANGE ? 0 : over
    if (isDown && extra === 0 && frameHeight > Math.min(needed, available) - MIN_CHANGE)
      return LIST_AT_REST
    next = { raise: lift + extra, extra, lift: 0, room: 0, isRaised, isDragged }
  }
  // The same object is no change to what is worked out from it.
  return isSame(last, next) ? last : next
}

/** The list raised by no more than the composer, once its offset has made up for the rest. */
export const settleListLift = (last: ListLift): ListLift => {
  'worklet'

  return last.extra === 0 ? last : { ...last, raise: last.raise - last.extra, extra: 0 }
}
