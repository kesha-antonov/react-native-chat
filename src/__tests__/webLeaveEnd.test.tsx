import React from 'react'
import { Platform } from 'react-native'
import { fireEvent, renderHook } from '@testing-library/react-native'

import { AnimatedList, MessagesContainer } from '../MessagesContainer'
import { ListState } from '../MessagesContainer/listState'
import { useLeaveEnd } from '../MessagesContainer/useLeaveEnd'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'

/** A browser's touch event: the position is on its touches, not on the event. */
const on = (isOnList: boolean) => ({ target: {}, currentTarget: { contains: () => isOnList } })
const touch = (pageY: number, isOnList = true) => ({ ...on(isOnList), nativeEvent: { touches: [{ pageY }] } })
const wheel = (deltaY: number, { isOnList = true, ctrlKey = false } = {}) => ({ ...on(isOnList), nativeEvent: { deltaY, ctrlKey } })

const setup = async (state: Partial<ListState> = {}) => {
  const cancelScroll = jest.fn()
  const listState = { isFollowingEnd: true, contentLength: 5000, scrollLength: 500, ...state } as ListState
  const { result } = await renderHook(() => useLeaveEnd(
    { current: { cancelScroll } as unknown as AnimatedList },
    () => listState
  ))
  const drag = (...ys: number[]) => {
    const [start, ...moves] = ys
    result.current?.onTouchStart(touch(start) as never)
    moves.forEach(y => result.current?.onTouchMove(touch(y) as never))
  }
  return { cancelScroll, drag, handlers: result.current }
}

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
})
afterEach(() => {
  jest.restoreAllMocks()
})

// React Native Web's scroll view never says that a drag begins. The list took the user's scroll for one
// that was over, and the next row to be measured took it back to the newest message, finger and all.
describe('scrolling away from the newest message, on the web', () => {
  it('has the list stop following its end with a finger', async () => {
    const { cancelScroll, drag } = await setup()
    drag(250, 277)
    expect(cancelScroll).toHaveBeenCalledTimes(1)
  })

  it('has the list stop following its end with the wheel', async () => {
    const { cancelScroll, handlers } = await setup()
    handlers?.onWheel(wheel(-20))
    expect(cancelScroll).toHaveBeenCalledTimes(1)
  })

  it('leaves the list following with a tap, or a scroll further down', async () => {
    const { cancelScroll, drag, handlers } = await setup()
    drag(250, 256)
    drag(250, 200)
    handlers?.onWheel(wheel(20))
    expect(cancelScroll).not.toHaveBeenCalled()
  })

  it('counts the way of a finger that turns around from where it turned', async () => {
    const { cancelScroll, drag } = await setup()
    drag(600, 300, 330)
    expect(cancelScroll).toHaveBeenCalledTimes(1)
  })

  it('leaves the list following while the page is zoomed, or a menu over it scrolls', async () => {
    const { cancelScroll, handlers } = await setup()
    handlers?.onWheel(wheel(-20, { ctrlKey: true }))
    handlers?.onWheel(wheel(-20, { isOnList: false }))
    handlers?.onTouchStart(touch(250, false) as never)
    handlers?.onTouchMove(touch(300, false) as never)
    expect(cancelScroll).not.toHaveBeenCalled()
  })

  it('leaves the list following with two fingers, and with the one that is left of them', async () => {
    const { cancelScroll, handlers } = await setup()
    handlers?.onTouchStart(touch(250) as never)
    handlers?.onTouchMove({ ...on(true), nativeEvent: { touches: [{ pageY: 300 }, { pageY: 400 }] } } as never)
    handlers?.onTouchMove(touch(400) as never)
    handlers?.onTouchMove(touch(405) as never)
    expect(cancelScroll).not.toHaveBeenCalled()
    handlers?.onTouchMove(touch(420) as never)
    expect(cancelScroll).toHaveBeenCalledTimes(1)
  })

  it('leaves the list following with two fingers that stay still before one is gone', async () => {
    const { cancelScroll, handlers } = await setup()
    handlers?.onTouchStart({ ...on(true), nativeEvent: { touches: [{ pageY: 300 }, { pageY: 400 }] } } as never)
    handlers?.onTouchMove(touch(401) as never)
    expect(cancelScroll).not.toHaveBeenCalled()
  })

  it('leaves alone a list that is not following, or that fits', async () => {
    const above = await setup({ isFollowingEnd: false })
    above.drag(250, 300)
    expect(above.cancelScroll).not.toHaveBeenCalled()

    const short = await setup({ contentLength: 500 })
    short.drag(250, 300)
    expect(short.cancelScroll).not.toHaveBeenCalled()
  })

  it('is wired to the messages', async () => {
    const cancelScroll = jest.fn()
    const list = { getState: () => ({ isFollowingEnd: true, contentLength: 5000, scrollLength: 500 }), cancelScroll }
    const listRef = { get current () {
      return list as unknown as AnimatedList
    }, set current (_) { /* the stand-in stays */ } }
    const { getByText } = await render(
      <MessagesContainer messages={[DEFAULT_TEST_MESSAGE]} user={{ _id: 1 }} forwardRef={listRef} />
    )
    const message = getByText(DEFAULT_TEST_MESSAGE.text)
    await fireEvent(message, 'touchStart', touch(250))
    await fireEvent(message, 'touchMove', touch(256))
    expect(cancelScroll).not.toHaveBeenCalled()
    await fireEvent(message, 'touchMove', touch(277))
    expect(cancelScroll).toHaveBeenCalledTimes(1)
    await fireEvent(message, 'wheel', wheel(-20))
    expect(cancelScroll).toHaveBeenCalledTimes(2)
  })
})

it('is left to the scroll view on iOS and Android', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios')
  expect((await setup()).handlers).toBeUndefined()
})
