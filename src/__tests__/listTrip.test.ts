import { planTrip } from '../MessagesContainer/listTrip'

const ROW = 50
const VIEWPORT = 500

/** A list of 100 rows of 50, all drawn before unless `isNew` says otherwise, going from `from` to `target`. */
function look (from: number, target: number, isNew: (index: number) => boolean = () => false, count = 100) {
  return {
    from,
    target,
    viewport: VIEWPORT,
    count,
    positionAtIndex: (index: number) => index * ROW,
    sizeAtIndex: (index: number) => isNew(index) ? undefined : ROW,
  }
}

const NOTHING_FIRST = { stretch: null, rows: null }

describe('planTrip', () => {
  it('sets out at once for a place nearby', () => {
    expect(planTrip(look(4450, 4500))).toEqual(NOTHING_FIRST)
    // The row that has just arrived is drawn by the list itself, just below its edge.
    expect(planTrip(look(4450, 4500, index => index === 99))).toEqual(NOTHING_FIRST)
    expect(planTrip(look(0, 0, () => false, 0))).toEqual(NOTHING_FIRST)
  })

  it('scrolls through rows it has drawn before', () => {
    expect(planTrip(look(3500, 4500))).toEqual(NOTHING_FIRST)
    expect(planTrip(look(1000, 100))).toEqual(NOTHING_FIRST)
  })

  // Its end was worked out from a guess at the new row's height, and the list stopped short of it.
  it('has a new row measured before it sets out', () => {
    expect(planTrip(look(3500, 4500, index => index === 99))).toEqual({ stretch: null, rows: [99, 99] })
    expect(planTrip(look(4000, 4500, index => index > 95))).toEqual({ stretch: null, rows: [96, 99] })
  })

  it('leaves new rows that are not on its way alone', () => {
    expect(planTrip(look(3500, 4500, index => index < 60))).toEqual(NOTHING_FIRST)
  })

  // Scrolled all the way in the same 0.3 s, the rows in between could not be drawn in time and the
  // list went by blank.
  it('goes on from close by when it is far away', () => {
    const down = planTrip(look(0, 4500))
    expect(down.stretch).toBe(VIEWPORT * 0.75)
    // Every row in sight from 375 above the end down to it, and one to spare
    expect(down.rows).toEqual([81, 99])

    const up = planTrip(look(4500, 500))
    expect(up.stretch).toBe(-VIEWPORT * 0.75)
    expect(up.rows).toEqual([9, 28])
  })

  it('does so sooner over rows it has not drawn yet', () => {
    expect(planTrip(look(3700, 4500, index => index > 80)).stretch).toBe(VIEWPORT * 0.75)
    expect(planTrip(look(3700, 4500)).stretch).toBeNull()
  })

  it('stays within the list', () => {
    expect(planTrip(look(4500, 0)).rows).toEqual([0, 18])
  })

  it('does not plan for a list that is not laid out', () => {
    expect(planTrip({ ...look(0, 4500), viewport: 0 })).toEqual(NOTHING_FIRST)
    expect(planTrip({ ...look(0, 4500), positionAtIndex: () => undefined })).toEqual(NOTHING_FIRST)
  })
})
