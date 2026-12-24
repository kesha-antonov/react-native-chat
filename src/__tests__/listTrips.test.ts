import { AnimatedList } from '../MessagesContainer'
import { createListTrips } from '../MessagesContainer/listTrips'

const ROW = 50
const VIEWPORT = 500
const COUNT = 100
const ROWS = Array.from({ length: COUNT }, (_, index) => ({ _id: index }))

/**
 * A list of 100 rows of 50, scrolled to `scroll`, that has drawn the rows from `drawnFrom` on, and
 * what is asked of it, in order. As with the real one, a scroll settles when the next one starts.
 */
function makeList (scroll: number, drawnFrom = 0, hiddenTop = 0) {
  const calls: [string, unknown][] = []
  const waysToEnd: unknown[] = []
  let settle = () => {}
  const scrollMethod = (name: string) => (params: unknown) => {
    settle()
    calls.push([name, params])
    return new Promise<void>(resolve => {
      settle = resolve
    })
  }
  const test = {
    calls,
    waysToEnd,
    scroll,
    drawnFrom,
    arrive: async () => {
      settle()
      await new Promise(resolve => setTimeout(resolve, 0))
    },
    names: () => calls.map(([name]) => name),
  }
  const handle = {
    scrollToEnd: scrollMethod('scrollToEnd'),
    scrollToKey: scrollMethod('scrollToKey'),
    scrollToIndex: scrollMethod('scrollToIndex'),
    scrollToOffset: scrollMethod('scrollToOffset'),
    scrollToItem: scrollMethod('scrollToItem'),
    cancelScroll: () => calls.push(['cancelScroll', undefined]),
    getState: () => ({
      data: ROWS,
      start: Math.floor(test.scroll / ROW),
      scrollLength: VIEWPORT,
      indexByKey: (key: string) => key in ROWS ? Number(key) : undefined,
      positionAtIndex: (index: number) => index in ROWS ? index * ROW : undefined,
      sizeAtIndex: (index: number) => index in ROWS ? ROW : undefined,
      elementAtIndex: (index: number) => index >= test.drawnFrom ? {} : undefined,
    }),
  } as unknown as AnimatedList
  const trips = createListTrips({
    keepRows: rows => calls.push(['keep', rows]),
    onWayToEnd: firstRow => waysToEnd.push(firstRow),
    getHiddenTop: () => hiddenTop,
  })
  return Object.assign(test, { trips, list: trips.wrap(handle) })
}

const NONE_DRAWN = COUNT
const frames = (count = 3) => new Promise(resolve => setTimeout(resolve, count * 17))

describe('createListTrips', () => {
  it('leaves a short way, and one without an animation, to the list', () => {
    const near = makeList(3600)
    near.list.scrollToEnd({ animated: true })
    expect(near.calls).toEqual([['scrollToEnd', { animated: true }]])

    const far = makeList(0)
    far.list.scrollToEnd({ animated: false })
    far.list.scrollToKey({ key: '90', animated: false })
    expect(far.calls).toEqual([['scrollToEnd', { animated: false }], ['scrollToKey', { key: '90', animated: false }]])
  })

  it('leaves a row the list does not have to the list', () => {
    const { list, calls } = makeList(0)
    list.scrollToKey({ key: 'gone' })
    list.scrollToItem({ item: { _id: 'gone' } })
    list.scrollToIndex({ index: 500 })
    expect(calls).toEqual([
      ['scrollToKey', { key: 'gone' }],
      ['scrollToItem', { item: { _id: 'gone' } }],
      ['scrollToIndex', { index: 500 }],
    ])
  })

  // The list's frame is kept as tall as it was when something opens above the chat, its top behind it.
  it('takes a row to what is on screen of a list whose top is hidden', () => {
    const { list, calls } = makeList(1000, 0, 60)
    list.scrollToKey({ key: '20', animated: false })
    list.scrollToIndex({ index: 20, animated: false, viewPosition: 0.5, viewOffset: 10 })
    list.scrollToItem({ item: ROWS[20], animated: false, viewPosition: 1 })
    list.scrollToIndex({ index: 99, animated: false })
    list.scrollToEnd({ animated: false })
    expect(calls).toEqual([
      ['scrollToKey', { key: '20', animated: false, viewOffset: 60 }],
      ['scrollToIndex', { index: 20, animated: false, viewPosition: 0.5, viewOffset: 40 }],
      ['scrollToItem', { item: ROWS[20], animated: false, viewPosition: 1 }],
      ['scrollToIndex', { index: 99, animated: false }],
      ['scrollToEnd', { animated: false }],
    ])
  })

  it('has the rows at the end drawn before it goes to a far end', async () => {
    const test = makeList(0, NONE_DRAWN)
    const done = jest.fn()
    test.list.scrollToEnd({ animated: true }).then(done)
    await frames()
    expect(test.calls).toEqual([['keep', [81, 99]]])

    test.drawnFrom = 81
    await frames()
    expect(test.calls.slice(1)).toEqual([
      ['scrollToIndex', { index: 99, animated: false, viewPosition: 1, viewOffset: 375 }],
      ['scrollToEnd', { animated: true }],
    ])
    expect(done).not.toHaveBeenCalled()

    await test.arrive()
    expect(done).toHaveBeenCalled()
    expect(test.calls.slice(3)).toEqual([['keep', null]])
  })

  it('goes to any row the same way, however it is named', async () => {
    const params = { animated: true, viewPosition: 0.5, viewOffset: 10 }
    const ways: [string, object, (list: AnimatedList) => void][] = [
      ['scrollToKey', { key: '20', ...params }, list => list.scrollToKey({ key: '20', ...params })],
      ['scrollToIndex', { index: 20, ...params }, list => list.scrollToIndex({ index: 20, ...params })],
      ['scrollToItem', { item: ROWS[20], ...params }, list => list.scrollToItem({ item: ROWS[20], ...params })],
    ]
    for (const [name, asked, go] of ways) {
      const { list, calls } = makeList(4500)
      go(list)
      await frames()
      // Row 20 in the middle: 1000 - 225 - 10 from the top, and 375 further down to start from
      expect(calls).toEqual([
        ['keep', [14, 33]],
        ['scrollToIndex', { index: 20, animated: false, viewPosition: 0.5, viewOffset: 10 - 375 }],
        [name, asked],
      ])
    }
  })

  // The list cannot put them there: it stops at its end, and the last stretch counts from that.
  it('scrolls as long a last stretch to a row near an end of the list', async () => {
    const top = makeList(4500)
    top.list.scrollToKey({ key: '1', viewPosition: 0.5 })
    await frames()
    // In the middle, row 1 would leave 175 empty above the first one.
    expect(top.calls[1]).toEqual(['scrollToIndex', { index: 1, animated: false, viewPosition: 0.5, viewOffset: -175 - 375 }])

    const bottom = makeList(0)
    bottom.list.scrollToIndex({ index: 98 })
    await frames()
    // At the top of the list, row 98 would leave 400 empty below the last one.
    expect(bottom.calls[1]).toEqual(['scrollToIndex', { index: 98, animated: false, viewPosition: 0, viewOffset: 400 + 375 }])

    // Unless told otherwise the list puts its last row at the bottom.
    const last = makeList(0)
    last.list.scrollToIndex({ index: 99 })
    await frames()
    expect(last.calls[1]).toEqual(['scrollToIndex', { index: 99, animated: false, viewPosition: 1, viewOffset: 375 }])
  })

  it('does not wait for long', async () => {
    const { list, names } = makeList(0, NONE_DRAWN)
    list.scrollToEnd({ animated: true })
    await frames(30)
    expect(names()).toEqual(['keep', 'scrollToIndex', 'scrollToEnd'])
  })

  it('is called off by the user before it sets out', async () => {
    const test = makeList(0, NONE_DRAWN)
    const done = jest.fn()
    test.list.scrollToEnd({ animated: true }).then(done)
    test.trips.callOff()
    test.drawnFrom = 0
    await frames()
    expect(test.calls).toEqual([['keep', [81, 99]], ['keep', null]])
    expect(done).toHaveBeenCalled()
  })

  it('lets go of the rows when the user takes over on the way', async () => {
    const test = makeList(0)
    test.list.scrollToEnd({ animated: true })
    await frames()
    test.trips.callOff()
    expect(test.calls.at(-1)).toEqual(['keep', null])
    await test.arrive()
    expect(test.names()).toEqual(['keep', 'scrollToIndex', 'scrollToEnd', 'keep'])
  })

  it('makes way for a scroll of another kind', async () => {
    const test = makeList(0, NONE_DRAWN)
    test.list.scrollToEnd({ animated: true })
    test.list.scrollToOffset({ offset: 100, animated: true })
    test.drawnFrom = 0
    await frames()
    expect(test.calls).toEqual([['keep', [81, 99]], ['keep', null], ['scrollToOffset', { offset: 100, animated: true }]])

    const cancelled = makeList(0, NONE_DRAWN)
    cancelled.list.scrollToEnd({ animated: true })
    cancelled.list.cancelScroll()
    cancelled.drawnFrom = 0
    await frames()
    expect(cancelled.names()).toEqual(['keep', 'keep', 'cancelScroll'])
  })

  it('sets out once for two in a row', async () => {
    const test = makeList(0)
    test.list.scrollToEnd({ animated: true })
    test.list.scrollToEnd({ animated: true })
    await frames()
    await test.arrive()
    expect(test.names().filter(name => name === 'scrollToEnd')).toHaveLength(1)
    expect(test.calls.at(-1)).toEqual(['keep', null])
  })

  it('holds on to the rows when it is asked again on the last stretch', async () => {
    const test = makeList(0)
    test.list.scrollToEnd({ animated: true })
    await frames()
    test.scroll = 4200
    test.list.scrollToEnd({ animated: true })
    await frames()
    expect(test.names()).toEqual(['keep', 'scrollToIndex', 'scrollToEnd', 'scrollToEnd'])

    await test.arrive()
    expect(test.calls.at(-1)).toEqual(['keep', null])
  })

  describe('on the way to the end', () => {
    it('says so from setting out until it is there, with the first row it has then', async () => {
      const near = makeList(3600)
      near.list.scrollToEnd({ animated: true })
      expect(near.waysToEnd).toEqual([ROWS[0]])
      await near.arrive()
      expect(near.waysToEnd).toEqual([ROWS[0], null])

      const far = makeList(0, NONE_DRAWN)
      far.list.scrollToEnd({ animated: true })
      await frames()
      expect(far.waysToEnd).toEqual([])
      far.drawnFrom = 0
      await frames()
      expect(far.waysToEnd).toEqual([ROWS[0]])
    })

    it('says when it goes elsewhere', async () => {
      const dragged = makeList(3600)
      dragged.list.scrollToEnd({ animated: true })
      dragged.trips.callOff()
      expect(dragged.waysToEnd).toEqual([ROWS[0], null])

      const quoted = makeList(3600)
      quoted.list.scrollToEnd({ animated: true })
      quoted.list.scrollToKey({ key: '70' })
      expect(quoted.waysToEnd).toEqual([ROWS[0], null])
    })

    it('stays on it when it sets out again', async () => {
      const test = makeList(3600)
      test.list.scrollToEnd({ animated: true })
      test.list.scrollToEnd({ animated: true })
      await new Promise(resolve => setTimeout(resolve, 0))
      expect(test.waysToEnd).toEqual([ROWS[0]])
      await test.arrive()
      expect(test.waysToEnd).toEqual([ROWS[0], null])
    })

    it('is not on it when it jumps there, or goes to a row', async () => {
      const test = makeList(3600)
      test.list.scrollToEnd({ animated: false })
      test.list.scrollToKey({ key: '70' })
      test.list.scrollToOffset({ offset: 100, animated: true })
      await test.arrive()
      expect(test.waysToEnd).toEqual([])
    })
  })
})
