import { pageDownAfterMove, PageDownState } from '../MessagesContainer/pageDownTravel'

const OFFSET = 200
const HIDDEN: PageDownState = { isShown: false, isShownByScroll: false, travel: 0, distance: 0 }

/** Moves through [offset, content height] pairs of a list 748 high, as recorded on a device. */
const run = (steps: [number, number][], start = HIDDEN) => {
  let content = steps[0][1]
  return steps.reduce((state, [y, height]) => {
    const next = pageDownAfterMove(state, Math.max(0, height - 748 - y), height !== content, OFFSET)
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

it('takes no content change for scrolling', () => {
  const reading = { ...HIDDEN, distance: 5000 }
  // Rows above the screen turn out shorter than estimated.
  expect(run([[4252, 10000], [4252, 9500]], reading)).toMatchObject({ isShown: false, travel: 0, distance: 4500 })
})
