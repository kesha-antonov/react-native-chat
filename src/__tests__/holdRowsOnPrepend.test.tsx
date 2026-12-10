import { renderHook } from '@testing-library/react-native'

import { AnimatedList } from '../MessagesContainer'
import { useHoldRowsOnPrepend } from '../MessagesContainer/useHoldRowsOnPrepend'
import { IMessage } from '../Models'

const DAY = new Date(2026, 0, 15, 20, 0).getTime()
const PREVIOUS_DAY = new Date(2026, 0, 14, 20, 0).getTime()

// Oldest first, as the list renders them: ids `from`..`from + count - 1`, a minute apart.
const messages = (from: number, count: number, start = DAY): IMessage[] =>
  Array.from({ length: count }, (_, k) => ({
    _id: from + k,
    text: `Message ${from + k}`,
    createdAt: new Date(start + (from + k) * 60000),
    user: { _id: (from + k) % 2 },
  }))

const setup = async (state: { start: number, isFollowingEnd?: boolean }) => {
  const anchorVisibleContent = jest.fn()
  const list = { getState: () => ({ isFollowingEnd: false, ...state }), anchorVisibleContent }
  const forwardRef = { current: list as unknown as AnimatedList }
  const loaded = messages(40, 40)
  const { rerender } = await renderHook(
    ({ data }: { data: IMessage[] }) => useHoldRowsOnPrepend(forwardRef, data),
    { initialProps: { data: loaded } }
  )
  return { anchorVisibleContent, loaded, rerender }
}

// #66: the date separator lives in the row of the first message of its day. An earlier page of
// the same day takes it away, and the list, which keeps the first row on screen in place, moved
// every row below by the separator's height. A page of another day moved them by how far off the
// estimated height of its last row was.
describe('useHoldRowsOnPrepend', () => {
  it('holds the row after the one that opened the day when a page of the same day lands', async () => {
    // The page lands: the row that opened the day (id 40) is now at index 20, first on screen.
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 20 })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).toHaveBeenCalledTimes(1)
    expect(anchorVisibleContent).toHaveBeenCalledWith({ key: '41' })
  })

  it('also when the last row of the page peeks out above it', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 19 })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).toHaveBeenCalledWith({ key: '41' })
  })

  it('also when the page is from another day: the new rows are measured above the anchor', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 19 })
    await rerender({ data: [...messages(20, 20, PREVIOUS_DAY - 40 * 60000), ...loaded] })
    expect(anchorVisibleContent).toHaveBeenCalledWith({ key: '41' })
  })

  it('leaves the list alone once that row has been scrolled past', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 25 })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })

  it('leaves the list alone while it follows the newest message', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 20, isFollowingEnd: true })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })

  it('leaves the list alone when the row after it went away in the same update', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 20 })
    await rerender({ data: [...messages(20, 20), loaded[0], ...loaded.slice(2)] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })

  it('leaves the list alone when messages arrive at the end', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 0 })
    await rerender({ data: [...loaded, ...messages(80, 1)] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })

  it('leaves the list alone when the conversation is replaced', async () => {
    const { anchorVisibleContent, rerender } = await setup({ start: 0 })
    await rerender({ data: messages(100, 60) })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })
})
