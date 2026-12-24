import { Platform } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'
import { SharedValue } from 'react-native-reanimated'

import { AnimatedList } from '../MessagesContainer'
import { AnimatedListProps } from '../MessagesContainer/types'
import { useListTrips } from '../MessagesContainer/useListTrips'
import { IMessage } from '../Models'

const makeRow = (_id: number): IMessage => ({ _id, text: '', createdAt: 0, user: { _id: 1 } })
const ROWS = Array.from({ length: 100 }, (_, index) => makeRow(index))

/** At the top of 100 rows of 50, in a list 500 high. */
const makeHandle = (start = 0, scrollToEnd = () => Promise.resolve()) => ({
  scrollToEnd: jest.fn(scrollToEnd),
  scrollToIndex: jest.fn(() => Promise.resolve()),
  getState: () => ({
    data: ROWS,
    start,
    scrollLength: 500,
    positionAtIndex: (index: number) => index in ROWS ? index * 50 : undefined,
    sizeAtIndex: (index: number) => index in ROWS ? 50 : undefined,
    elementAtIndex: () => undefined,
  }),
}) as unknown as AnimatedList

const frameTop = { get: () => 0 } as SharedValue<number>
const room = { get: () => 0 } as SharedValue<number>

const setup = async (listProps?: Partial<AnimatedListProps>, handle = makeHandle()) => {
  const forwardRef = { current: null as AnimatedList | null }
  const { result, rerender } = await renderHook(
    ({ rows }: { rows: IMessage[] }) => useListTrips({ forwardRef, listProps, frameTop, room, scrollOffset: room, keyboardLift: null, rows }),
    { initialProps: { rows: ROWS } }
  )
  await act(() => result.current.listRef(handle))
  return { forwardRef, handle, result, showRows: (rows: IMessage[]) => rerender({ rows }) }
}

const lastRows = Array.from({ length: 19 }, (_, index) => 81 + index)

describe('useListTrips', () => {
  afterEach(() => jest.restoreAllMocks())

  it('has the list draw the rows a far scroll goes to, until the user takes over', async () => {
    const { forwardRef, handle, result } = await setup()
    expect(result.current.alwaysRender).toBeUndefined()

    await act(() => {
      forwardRef.current?.scrollToEnd({ animated: true })
    })
    expect(result.current.alwaysRender).toEqual({ indices: lastRows })
    expect(handle.scrollToEnd).not.toHaveBeenCalled()

    await act(() => result.current.callOffTrip())
    expect(result.current.alwaysRender).toBeUndefined()
  })

  it('keeps the rows the app wants drawn', async () => {
    const { forwardRef, result } = await setup({ alwaysRender: { top: 1, indices: [40] } })
    await act(() => {
      forwardRef.current?.scrollToEnd({ animated: true })
    })
    expect(result.current.alwaysRender).toEqual({ top: 1, indices: [40, ...lastRows] })
    await act(() => result.current.callOffTrip())
    expect(result.current.alwaysRender).toEqual({ top: 1, indices: [40] })
  })

  it('empties the ref with the list', async () => {
    const { forwardRef, result } = await setup()
    await act(() => result.current.listRef(null))
    expect(forwardRef.current).toBeNull()
  })

  it('leaves the web\'s list to scroll by itself', async () => {
    jest.replaceProperty(Platform, 'OS', 'web')
    const { forwardRef, handle } = await setup()
    expect(forwardRef.current).toBe(handle)
  })

  // The engine keeps the rows in place by the row it scrolls to: a message arriving on the way to the
  // last one became that row, and everything on screen stepped back by how much shorter it is.
  describe('on the way to the newest message', () => {
    const goToEnd = async (listProps?: Partial<AnimatedListProps>) => {
      let arrive = () => {}
      const near = makeHandle(80, () => new Promise(resolve => {
        arrive = resolve
      }))
      const test = await setup(listProps, near)
      const before = test.result.current.maintainVisibleContentPosition
      await act(() => {
        test.forwardRef.current?.scrollToEnd({ animated: true })
      })
      return { ...test, before, arrive: () => act(() => arrive()) }
    }

    it('does not have the list keep its rows in place', async () => {
      const { before, result, showRows, arrive } = await goToEnd()
      expect(before).toBe(true)
      expect(result.current.maintainVisibleContentPosition).toBe(false)
      await showRows([...ROWS, makeRow(100)])
      expect(result.current.maintainVisibleContentPosition).toBe(false)

      await arrive()
      expect(result.current.maintainVisibleContentPosition).toBe(true)
    })

    it('has it keep them when an earlier page lands', async () => {
      const { result, showRows } = await goToEnd()
      await showRows([makeRow(-1), ...ROWS])
      expect(result.current.maintainVisibleContentPosition).toBe(true)
    })

    it('goes by what the app has set otherwise', async () => {
      const { before, result, arrive } = await goToEnd({ maintainVisibleContentPosition: { size: false } })
      expect(before).toEqual({ size: false })
      expect(result.current.maintainVisibleContentPosition).toBe(false)
      await arrive()
      expect(result.current.maintainVisibleContentPosition).toEqual({ size: false })
    })
  })
})
