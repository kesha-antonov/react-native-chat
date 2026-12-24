import { LIST_AT_REST, ListLift, planListLift, settleListLift } from '../MessagesContainer/listLift'

const AVAILABLE = 666
const KEYBOARD = 294

// A conversation with blank space above it has nothing to scroll. The list keeps it at the bottom with
// a spacer that it works out in JavaScript, room for the keyboard included, some frames after the
// composer has moved: the rows jumped up, or stayed behind and dropped. Moved as a whole, the list
// goes with the composer in every frame and has nothing to work out.
describe('how the list goes up with the composer', () => {
  const change = {
    lift: 0,
    room: 0,
    needed: 130,
    available: AVAILABLE,
    frameHeight: AVAILABLE,
    offset: 0,
    isTopAligned: false,
    isDragged: false,
  }

  it('moves a conversation with space above it as a whole', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: 100, room: KEYBOARD }))
      .toMatchObject({ raise: 100, lift: 0, room: 0 })
    expect(planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: 600 }))
      .toMatchObject({ raise: KEYBOARD, lift: 0, room: 0 })
  })

  it('scrolls one that fills the list, in the room it has for that', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: 100, room: KEYBOARD, needed: 900 }))
      .toMatchObject({ raise: 0, lift: 100, room: KEYBOARD })
    expect(planListLift(LIST_AT_REST, { ...change, lift: 100, room: KEYBOARD, needed: AVAILABLE }))
      .toMatchObject({ raise: 0, lift: 100, room: KEYBOARD })
  })

  // A reply bar takes its height, and the keyboard comes up right after it: the frame has its old height
  // for a moment, and the blank above the rows with it.
  it('moves one that has only just become too long for its space as a whole', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: 100, room: KEYBOARD, needed: 640, available: AVAILABLE - 44 }))
      .toMatchObject({ raise: 100, lift: 0, room: 0 })
  })

  it('scrolls rows that start at the top', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: 100, room: KEYBOARD, isTopAligned: true }))
      .toMatchObject({ raise: 0, lift: 100, room: KEYBOARD })
  })

  it('moves rows that are not measured yet as a whole', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: Infinity }))
      .toMatchObject({ raise: KEYBOARD, room: 0 })
    expect(planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: 900, available: 0, frameHeight: 0 }))
      .toMatchObject({ raise: KEYBOARD, room: 0 })
  })

  // An empty chat has its own state in the middle of the list, which was scrolled off the top.
  it('moves an empty list as a whole, wherever its rows will start', () => {
    expect(planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: Infinity, isTopAligned: true }))
      .toMatchObject({ raise: KEYBOARD, lift: 0, room: 0 })
  })

  // Android makes the room before anything moves.
  it('settles on one of the two before it sets out', () => {
    const settled = planListLift(LIST_AT_REST, { ...change, room: KEYBOARD })
    expect(settled).toMatchObject({ raise: 0, lift: 0, room: 0 })
    expect(planListLift(settled, { ...change, lift: 20, room: KEYBOARD, needed: 900 }))
      .toMatchObject({ raise: 20, lift: 0, room: 0 })
  })

  it('stays with it until the chat is back down, whatever the messages do meanwhile', () => {
    const raised = planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD })
    expect(planListLift(raised, { ...change, lift: 200, room: KEYBOARD, needed: 900, offset: 234 }))
      .toMatchObject({ raise: 200, lift: 0, room: 0 })

    const scrolled = planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: 900 })
    expect(planListLift(scrolled, { ...change, lift: 200, room: KEYBOARD, needed: 130 }))
      .toMatchObject({ raise: 0, lift: 200, room: KEYBOARD })
  })

  it('settles anew for the next lift', () => {
    const raised = planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD })
    const down = planListLift(raised, { ...change, needed: 900, offset: 234 })
    expect(down).toBe(LIST_AT_REST)
    expect(planListLift(down, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: 900 }))
      .toMatchObject({ raise: 0, lift: KEYBOARD, room: KEYBOARD })
  })

  it('is the same object while nothing changes, which has nothing drawn again', () => {
    const raised = planListLift(LIST_AT_REST, { ...change, lift: KEYBOARD, room: KEYBOARD })
    expect(planListLift(raised, { ...change, lift: KEYBOARD, room: KEYBOARD, needed: 150 })).toBe(raised)
    expect(planListLift(LIST_AT_REST, change)).toBe(LIST_AT_REST)
  })
})

/**
 * A chat raised by the keyboard whose frame has the height left above it since (`ListFrame`), as its
 * user sees it: `top` is where the first row is, counted from the top of the space, and `below` how
 * much of the last one is behind the composer.
 */
const chat = ({ needed, frameHeight = AVAILABLE - KEYBOARD, offset = needed - frameHeight }: { needed: number, frameHeight?: number, offset?: number }) => {
  let lift = KEYBOARD
  let isDragged = false
  let last: ListLift = { ...LIST_AT_REST, raise: KEYBOARD, isRaised: true }
  const look = () => {
    last = planListLift(last, { lift, room: lift, needed, available: AVAILABLE, frameHeight, offset, isTopAligned: false, isDragged })
    const top = AVAILABLE - frameHeight - last.raise - offset
    return { top, below: top + needed - (AVAILABLE - lift) }
  }
  return {
    look,
    state: () => last,
    offset: () => offset,
    scrollTo: (to: number) => {
      offset = to
      return look()
    },
    liftTo: (to: number) => {
      lift = to
      return look()
    },
    dragTo: (to: { offset: number, lift: number }) => {
      isDragged = true
      offset = to.offset
      lift = to.lift
      return look()
    },
    letGo: (to: number) => {
      isDragged = false
      lift = to
      return look()
    },
  }
}

describe('a raised chat that fits the screen without the keyboard only', () => {
  const NEEDED = 650
  const REST = { top: AVAILABLE - NEEDED, below: 0 }

  it('rides on the composer', () => {
    const { look, liftTo } = chat({ needed: NEEDED })
    expect(look()).toEqual({ top: -278, below: 0 })
    expect(liftTo(100)).toEqual({ top: -84, below: 0 })
    expect(liftTo(0)).toEqual(REST)
  })

  it('has its older rows scrolled into sight', () => {
    const { scrollTo, state } = chat({ needed: NEEDED })
    expect(scrollTo(0)).toEqual({ top: 0, below: 278 })
    expect(state().raise).toBe(KEYBOARD)
  })

  // The rows went down with the composer from where they were scrolled to, a blank space opened above
  // them, and they snapped back once the frame had its height again.
  it('comes down to its place from wherever it was scrolled to', () => {
    const { scrollTo, liftTo } = chat({ needed: NEEDED })
    scrollTo(159)
    expect(liftTo(0)).toEqual(REST)
  })

  it('leaves no blank space above the rows on the way', () => {
    const { scrollTo, liftTo } = chat({ needed: NEEDED })
    scrollTo(0)
    for (const lift of [250, 200, 100, 17])
      expect(liftTo(lift).top).toBe(0)
    expect(liftTo(10)).toEqual({ top: 6, below: 0 })
  })

  // The offset was set to what the frame went down by. The list was in its own way back from beyond
  // its top at that moment, which went on over it: the rows were 290 lower in the next frame.
  it('comes back to its place, let go of with the keyboard, without a scroll of ours', () => {
    const { dragTo, letGo, scrollTo } = chat({ needed: NEEDED })
    expect(dragTo({ offset: 100, lift: KEYBOARD }).top).toBe(-100)
    expect(dragTo({ offset: -88, lift: 38 }).top).toBe(88)
    expect(letGo(0).top).toBe(88)
    // The list bounces back by itself.
    expect(scrollTo(-60).top).toBe(60)
    expect(scrollTo(-10)).toEqual(REST)
    expect(scrollTo(0)).toEqual(REST)
  })

  it('has nothing to scroll once it is down, though its frame is short for a moment longer', () => {
    const { liftTo, scrollTo } = chat({ needed: NEEDED })
    liftTo(0)
    expect(scrollTo(200)).toEqual(REST)
    expect(scrollTo(0)).toEqual(REST)
  })

  it('is at rest once its frame has the height it needs', () => {
    const { liftTo, state } = chat({ needed: NEEDED })
    liftTo(0)
    expect(state().isRaised).toBe(true)
    expect(planListLift(state(), {
      lift: 0, room: 0, needed: NEEDED, available: AVAILABLE, frameHeight: NEEDED, offset: 0, isTopAligned: false, isDragged: false,
    })).toBe(LIST_AT_REST)
  })
})

// On iOS a finger that pulls the list down takes the keyboard along once it gets there.
describe('a raised chat under a finger that drags the keyboard down', () => {
  it('goes with the finger that scrolls it, and not with the composer', () => {
    const { dragTo } = chat({ needed: 2000 })
    const { top } = dragTo({ offset: 1400, lift: KEYBOARD })
    expect(dragTo({ offset: 1300, lift: 200 }).top).toBe(top + 100)
    expect(dragTo({ offset: 1200, lift: 100 }).top).toBe(top + 200)
  })

  it('does not leave the rows hanging above the composer', () => {
    // Nothing to scroll: they have only been pulled 40 down, and the composer is 94 lower.
    const { dragTo } = chat({ needed: 372 })
    expect(dragTo({ offset: -40, lift: 200 }).below).toBe(0)
    expect(dragTo({ offset: 0, lift: 0 }).below).toBe(0)
  })

  // Neither an empty chat nor one that is opening has rows to go with the finger.
  it('goes down with the composer without any rows', () => {
    const { dragTo, letGo, state } = chat({ needed: Infinity, frameHeight: AVAILABLE, offset: 0 })
    dragTo({ offset: 0, lift: 200 })
    expect(state()).toMatchObject({ raise: 200, extra: 0 })
    letGo(0)
    expect(state()).toBe(LIST_AT_REST)
  })

  it('takes them back up with a keyboard that goes back up', () => {
    const { dragTo, letGo } = chat({ needed: 372 })
    dragTo({ offset: 0, lift: 50 })
    expect(dragTo({ offset: 0, lift: 180 }).below).toBe(0)
    expect(letGo(KEYBOARD).below).toBe(0)
  })

  it('leaves them where the finger has, and to the momentum it gave them', () => {
    const { dragTo, letGo, scrollTo } = chat({ needed: 2000 })
    const { top } = dragTo({ offset: 1128, lift: 20 })
    expect(letGo(0).top).toBe(top)
    expect(scrollTo(1000).top).toBe(top + 128)
  })

  it('leaves them there when the keyboard goes back up too', () => {
    const { dragTo, letGo } = chat({ needed: 2000 })
    const { top } = dragTo({ offset: 1200, lift: 200 })
    expect(letGo(KEYBOARD).top).toBe(top)
  })

  // Let go of before its frame had got shorter for the keyboard.
  it('leaves them there with a frame that has its height already', () => {
    const { dragTo, letGo, state } = chat({ needed: 2000, frameHeight: AVAILABLE })
    const { top } = dragTo({ offset: 900, lift: 20 })
    expect(letGo(0).top).toBe(top)
    expect(state().isRaised).toBe(true)
  })

  it('has them ride on the composer again when that goes up next', () => {
    const { dragTo, letGo, liftTo } = chat({ needed: 2000 })
    dragTo({ offset: 1128, lift: 20 })
    const { top } = letGo(0)
    expect(liftTo(100).top).toBe(top - 100)
    expect(liftTo(KEYBOARD).top).toBe(top - KEYBOARD)
  })

  it('ends at the newest message, however far the list itself could go', () => {
    const { dragTo, letGo, scrollTo } = chat({ needed: 2000 })
    dragTo({ offset: 1128, lift: 20 })
    letGo(0)
    expect(scrollTo(1500).below).toBe(0)
    expect(scrollTo(1628).below).toBe(0)
  })
})

// What the list is raised by beyond the composer goes into its offset once all is still: in one piece
// with the frame's height (`ListFrame`).
describe('settling a raised chat', () => {
  it('has it raised by as much as the composer again', () => {
    const { dragTo, letGo, state } = chat({ needed: 2000 })
    dragTo({ offset: 1128, lift: 20 })
    letGo(0)
    expect(state()).toMatchObject({ raise: KEYBOARD, extra: KEYBOARD })
    expect(settleListLift(state())).toMatchObject({ raise: 0, extra: 0, isRaised: true })
  })

  it('is the same object when there is nothing to settle', () => {
    const { look, state } = chat({ needed: 2000 })
    look()
    expect(settleListLift(state())).toBe(state())
  })
})
