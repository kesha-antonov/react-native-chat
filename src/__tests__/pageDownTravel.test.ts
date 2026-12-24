import { distanceFromNewest, isListResized, pageDownAfterMove, PageDownState } from '../MessagesContainer/pageDownTravel'

const OFFSET = 200
const HIDDEN: PageDownState = { isShown: false, isShownByScroll: false, isReturnDue: false, travel: 0, distance: 0 }

/** Moves through [offset, content height] pairs of a list 748 high, as recorded on a device. */
const run = (steps: [number, number][], start = HIDDEN) => {
  let content = steps[0][1]
  return steps.reduce((state, [y, height]) => {
    const next = pageDownAfterMove(state, { distance: Math.max(0, height - 748 - y), isResized: height !== content, isFollowingEnd: false }, OFFSET)
    content = height
    return next
  }, start)
}

it('is hidden in a chat whose content settles after it has scrolled to its end', () => {
  expect(run([[0, 127689], [126915, 127689], [126915, 127663]]).isShown).toBe(false)
})

it('comes up on the way back to the newest message, and goes at it', () => {
  const away: [number, number][] = [[9252, 10000], [8000, 10000], [7000, 10000]]
  expect(run(away).isShown).toBe(false)
  expect(run([...away, [7150, 10000]]).isShown).toBe(false)
  expect(run([...away, [7150, 10000], [7250, 10000]])).toMatchObject({ isShown: true, isShownByScroll: true })
  expect(run([...away, [7250, 10000], [9250, 10000]]).isShown).toBe(false)
})

it('goes when the list scrolls away again, unless a jump to a quoted message brought it up', () => {
  const away: [number, number][] = [[7000, 10000], [6900, 10000], [6700, 10000]]
  const shown = { ...HIDDEN, isShown: true, distance: 2252 }
  expect(run(away, { ...shown, isShownByScroll: true }).isShown).toBe(false)
  expect(run(away, shown).isShown).toBe(true)
})

// The rows around the quoted message are drawn before the list sets out for it, and that changes
// the height of the content.
it('comes up for the way back from a tapped quote as the list leaves the newest message', () => {
  const tapped: PageDownState = { ...HIDDEN, isReturnDue: true }
  const waiting = [3, 9, 0].reduce((state, distance) =>
    pageDownAfterMove(state, { distance, isResized: true, isFollowingEnd: true }, OFFSET), tapped)
  expect(waiting).toEqual(tapped)

  const move = { isResized: false, isFollowingEnd: false }
  const away = pageDownAfterMove(waiting, { ...move, distance: 60 }, OFFSET)
  expect(away).toMatchObject({ isShown: true, isShownByScroll: false, isReturnDue: false })
  expect(pageDownAfterMove(away, { ...move, distance: 0 }, OFFSET).isShown).toBe(false)
})

// A quote of a message in sight of the newest one takes no scroll, and left the button up there.
it('is not up at the newest message', () => {
  const shown: PageDownState = { ...HIDDEN, isShown: true }
  expect(pageDownAfterMove(shown, { distance: 0, isResized: false, isFollowingEnd: false }, OFFSET).isShown).toBe(false)
})

it('takes no content change for scrolling', () => {
  const reading = { ...HIDDEN, distance: 5000 }
  // Rows above the screen turn out shorter than estimated.
  expect(run([[4252, 10000], [4252, 9500]], reading)).toMatchObject({ isShown: false, travel: 0, distance: 4500 })
})

describe('with the keyboard open', () => {
  const LIST = 748
  const LIFT = 300
  const CONTENT = 10000
  // The keyboard gives the list that much more to scroll: its end is further down.
  const END = CONTENT - LIST + LIFT
  const moveTo = (state: PageDownState, y: number) =>
    pageDownAfterMove(state, { distance: distanceFromNewest(CONTENT, LIST, y, LIFT), isResized: false, isFollowingEnd: false }, OFFSET)

  it('measures to where the list ends above the keyboard', () => {
    expect(distanceFromNewest(CONTENT, LIST, END, LIFT)).toBe(0)
    expect(distanceFromNewest(CONTENT, LIST, END - 120, LIFT)).toBe(120)
    expect(distanceFromNewest(CONTENT, LIST, CONTENT - LIST, 0)).toBe(0)
    // Past the end, as the list bounces.
    expect(distanceFromNewest(CONTENT, LIST, END + 40, LIFT)).toBe(0)
  })

  it('keeps the button until the newest message is reached, not a keyboard short of it', () => {
    const shown: PageDownState = { isShown: true, isShownByScroll: true, travel: 0, distance: 900 }
    // Where the list ended with the keyboard closed: the newest messages are still under it.
    const short = moveTo(shown, CONTENT - LIST)
    expect(short.isShown).toBe(true)
    expect(moveTo(short, END).isShown).toBe(false)
  })

  it('keeps the button a tapped quote brought up while the list leaves the newest message', () => {
    const jumped: PageDownState = { ...HIDDEN, isReturnDue: true }
    const state = [END - 60, END - 180, END - 420].reduce(moveTo, jumped)
    expect(state.isShown).toBe(true)
  })

  it('takes the keyboard lifting the list for no scrolling', () => {
    const READING = 4000
    const reading: PageDownState = { ...HIDDEN, distance: CONTENT - LIST - READING }
    // The keyboard comes up and the list scrolls by as much: the newest message is no nearer.
    const opened = pageDownAfterMove(reading, { distance: distanceFromNewest(CONTENT, LIST, READING + LIFT, LIFT), isResized: false, isFollowingEnd: false }, OFFSET)
    expect(opened).toMatchObject({ isShown: false, travel: 0, distance: reading.distance })
    const shown: PageDownState = { ...reading, isShown: true, isShownByScroll: true }
    const closed = [READING + LIFT, READING].map((y, index) => distanceFromNewest(CONTENT, LIST, y, index === 0 ? LIFT : 0))
      .reduce((state, distance) => pageDownAfterMove(state, { distance, isResized: false, isFollowingEnd: false }, OFFSET), shown)
    expect(closed).toMatchObject({ isShown: true, travel: 0 })
  })

  // The list cannot go back with the keyboard there, so the messages below come into sight.
  it('takes the keyboard closing over the start of the history for no scrolling', () => {
    const sizes = [300, 200, 80, 0, 0].map(lift => ({ contentHeight: CONTENT, listHeight: LIST, lift }))
    const distanceAt = (index: number) => distanceFromNewest(CONTENT, LIST, 0, sizes[index].lift)
    let state: PageDownState = { ...HIDDEN, distance: distanceAt(0) }
    for (let index = 1; index < sizes.length; index++)
      state = pageDownAfterMove(state, {
        distance: distanceAt(index),
        isResized: isListResized(sizes[index - 1], sizes[index]),
        isFollowingEnd: false,
      }, OFFSET)
    expect(state).toEqual({ ...HIDDEN, distance: CONTENT - LIST })
  })
})

it('knows a list that was only scrolled from one that changed its size', () => {
  const size = { contentHeight: 10000, listHeight: 748, lift: 0 }
  expect(isListResized(size, { ...size })).toBe(false)
  expect(isListResized(size, { ...size, contentHeight: 10040 })).toBe(true)
  expect(isListResized(size, { ...size, listHeight: 730 })).toBe(true)
  expect(isListResized(size, { ...size, lift: 12 })).toBe(true)
})

it('takes the list springing back from a pull past its top for no scrolling', () => {
  const pulled = [0, -60, -140, -90, -30, 0].map(y => distanceFromNewest(10000, 748, y, 0))
  expect(pulled.every(distance => distance === 9252)).toBe(true)
  const reading: PageDownState = { ...HIDDEN, distance: 9252 }
  expect(pulled.reduce((state, distance) => pageDownAfterMove(state, { distance, isResized: false, isFollowingEnd: false }, OFFSET), reading)).toMatchObject({ isShown: false, travel: 0 })
})

describe('while the list goes to its newest message by itself', () => {
  // As a press of the button, a message sent from up in the history or a tall one arriving has it.
  const follow = (state: PageDownState, distance: number) =>
    pageDownAfterMove(state, { distance, isResized: false, isFollowingEnd: true }, OFFSET)

  it('stays down all the way', () => {
    let state: PageDownState = { ...HIDDEN, distance: 3000 }
    for (const distance of [2400, 1500, 700, 300, 40, 0]) {
      state = follow(state, distance)
      expect({ distance, isShown: state.isShown }).toEqual({ distance, isShown: false })
    }
  })

  it('leaves a button that is up already until the newest message is reached', () => {
    const shown: PageDownState = { isShown: true, isShownByScroll: true, travel: 0, distance: 3000 }
    const onTheWay = [2400, 700, 40].reduce(follow, shown)
    expect(onTheWay.isShown).toBe(true)
    expect(follow(onTheWay, 0).isShown).toBe(false)
  })

  it('comes up when the user takes over and scrolls on', () => {
    const stopped = [2400, 1500].reduce(follow, { ...HIDDEN, distance: 3000 })
    expect(pageDownAfterMove(stopped, { distance: 1250, isResized: false, isFollowingEnd: false }, OFFSET).isShown).toBe(true)
  })
})
