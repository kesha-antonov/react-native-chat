import { LayoutChangeEvent, Platform } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'

import { useListMetrics } from '../MessagesContainer/useListMetrics'

const layoutOf = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height } } }) as LayoutChangeEvent

// A chat that fits the list follows its newest message at once: an animated scroll holds back the space
// that keeps it at the bottom.
describe('following the newest message', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  const open = async (listHeight: number, contentHeight: number, listProps?: Parameters<typeof useListMetrics>[0]) => {
    const { result } = await renderHook(() => useListMetrics(listProps))
    const metrics = result
    await act(() => {
      metrics.current.onLayoutList(layoutOf(listHeight))
      metrics.current.onContentSizeChange(400, contentHeight)
    })
    // The list takes a moment to settle, and follows without an animation meanwhile.
    await act(() => jest.advanceTimersByTime(1000))
    return {
      contentHeight: () => metrics.current.contentHeight.value,
      isAnimated: () => metrics.current.maintainScrollAtEnd.animated,
      isTakenFurther: () => metrics.current.isFollowTakenFurther,
      layOut: (height: number) => act(() => metrics.current.onLayoutList(layoutOf(height))),
      fill: (height: number) => act(() => metrics.current.onContentSizeChange(400, height)),
    }
  }

  it('scrolls there in a chat longer than the list, and not in one that fits it', async () => {
    expect((await open(666, 5000)).isAnimated()).toBe(true)
    expect((await open(666, 666)).isAnimated()).toBe(false)
  })

  // The space that holds a short chat at the bottom goes and comes with the list's height.
  it('knows a chat that fits again once the keyboard has given the list its height back', async () => {
    const chat = await open(666, 666)

    await chat.layOut(372)
    await chat.fill(650)
    expect(chat.isAnimated()).toBe(true)

    await chat.fill(666)
    await chat.layOut(666)
    expect(chat.isAnimated()).toBe(false)
  })

  it('knows one that no longer fits a shorter list', async () => {
    const chat = await open(666, 650)
    await chat.layOut(372)
    expect(chat.isAnimated()).toBe(true)
  })

  // A screen that covers the chat hides it, and React Native Web then gives its content as 0 tall.
  it('remembers on the web how tall the content of a chat that goes out of sight was', async () => {
    jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
    const chat = await open(666, 5000)
    await chat.fill(0)
    expect(chat.contentHeight()).toBe(5000)
    // Once back it goes to its end at once: on its way there the rows are measured again, and an
    // animated scroll stopped short in Firefox.
    expect(chat.isAnimated()).toBe(false)
  })

  it('takes an animated scroll there the rest of the way, unless the app has set what to follow', async () => {
    const newMessagesOnly = { maintainScrollAtEnd: { animated: true, on: { dataChange: true } } }

    expect((await open(666, 5000)).isTakenFurther()).toBe(true)
    expect((await open(666, 666)).isTakenFurther()).toBe(false)
    expect((await open(666, 5000, newMessagesOnly)).isTakenFurther()).toBe(false)
  })
})
