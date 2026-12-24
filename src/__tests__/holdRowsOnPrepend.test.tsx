import { Platform } from 'react-native'
import { renderHook } from '@testing-library/react-native'

import { AnimatedList } from '../MessagesContainer'
import { scrollToMessageKey } from '../MessagesContainer/scrollToMessageKey'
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

const setup = async (state: { start: number | null, isFollowingEnd?: boolean }, loaded = messages(40, 40)) => {
  const anchorVisibleContent = jest.fn()
  // A scroll to a message runs until the test settles it.
  let settleScroll = () => {}
  const scrollToKey = () => new Promise<void>(resolve => {
    settleScroll = resolve
  })
  const list = { getState: () => ({ isFollowingEnd: false, ...state }), anchorVisibleContent, scrollToKey }
  const forwardRef = { current: list as unknown as AnimatedList }
  const { rerender } = await renderHook(
    ({ data }: { data: IMessage[] }) => useHoldRowsOnPrepend(forwardRef, data),
    { initialProps: { data: loaded } }
  )
  return { anchorVisibleContent, list: forwardRef.current, loaded, rerender, settleScroll: () => settleScroll() }
}

// #66: the date separator lives in the row of the first message of its day. An earlier page of
// the same day takes it away, and the list, which keeps the first row on screen in place, moved
// every row below by the separator's height. A page of another day moved them by how far off the
// estimated height of its last row was.
describe('useHoldRowsOnPrepend', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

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

  it('also when the newest messages are let go in the same update', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 19 })
    await rerender({ data: [...messages(20, 20), ...loaded.slice(0, 20)] })
    expect(anchorVisibleContent).toHaveBeenCalledWith({ key: '41' })
  })

  // Legend List would leave the hold aside until the scroll is over, then take the list back to
  // where the page landed, away from the message it scrolled to.
  it('leaves the list alone while it scrolls to a message', async () => {
    const { anchorVisibleContent, list, loaded, rerender, settleScroll } = await setup({ start: 20 })
    scrollToMessageKey(list, { key: '45', animated: true })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()

    settleScroll()
    await Promise.resolve()
    await rerender({ data: [...messages(0, 20), ...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).toHaveBeenCalledWith({ key: '21' })
  })

  it('leaves the list alone with no row on screen', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: null })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })

  it('leaves the list alone with a single message loaded: there is no row after it to hold', async () => {
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 0 }, messages(40, 1))
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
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

  it('leaves the list alone on the web, where it keeps the rows in place by itself', async () => {
    jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
    const { anchorVisibleContent, loaded, rerender } = await setup({ start: 20 })
    await rerender({ data: [...messages(20, 20), ...loaded] })
    expect(anchorVisibleContent).not.toHaveBeenCalled()
  })
})
