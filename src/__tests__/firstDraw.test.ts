import { LayoutChangeEvent, Platform } from 'react-native'
import { act, renderHook } from '@testing-library/react-native'

import { AnimatedListProps } from '../MessagesContainer/types'
import { useListMetrics } from '../MessagesContainer/useListMetrics'
import { IMessage } from '../Models'

type ListProps = AnimatedListProps<IMessage>
const INFO = { elapsedTimeInMs: 1 }

const os = Object.getOwnPropertyDescriptor(Platform, 'OS')!
const setOS = (value: string) => Object.defineProperty(Platform, 'OS', { configurable: true, value })

describe('the first draw of the message list', () => {
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', os)
  })

  it('stays close to the screen until the list has loaded on the web', async () => {
    setOS('web')
    const onLoad = jest.fn()
    const listProps = { onLoad } as unknown as ListProps
    const { result } = await renderHook(() => useListMetrics(listProps))
    expect(result.current.drawDistance).toBe(51)

    await act(() => result.current.onLoad(INFO))
    // Unset: the list's own default.
    expect(result.current.drawDistance).toBeUndefined()
    expect(onLoad).toHaveBeenCalledWith(INFO)
  })

  it('goes back to the distance the app asked for, and never draws more than that', async () => {
    setOS('web')
    const wide = { drawDistance: 500 } as ListProps
    const { result } = await renderHook(() => useListMetrics(wide))
    expect(result.current.drawDistance).toBe(51)
    await act(() => result.current.onLoad(INFO))
    expect(result.current.drawDistance).toBe(500)

    const narrow = { drawDistance: 10 } as ListProps
    const { result: small } = await renderHook(() => useListMetrics(narrow))
    expect(small.current.drawDistance).toBe(10)
  })

  // Rows drawn after loading made the list jump for a frame there.
  it.each(['ios', 'android'])('goes the whole distance from the start, and does not render again on loading (%s)', async platform => {
    setOS(platform)
    const onLoad = jest.fn()
    const listProps = { drawDistance: 500, onLoad } as unknown as ListProps
    let renders = 0
    const { result } = await renderHook(() => {
      renders++
      return useListMetrics(listProps)
    })
    expect(result.current.drawDistance).toBe(500)

    const before = renders
    await act(() => result.current.onLoad(INFO))
    expect(result.current.drawDistance).toBe(500)
    expect(renders).toBe(before)
    expect(onLoad).toHaveBeenCalledWith(INFO)

    const { result: unset } = await renderHook(() => useListMetrics(undefined))
    expect(unset.current.drawDistance).toBeUndefined()
  })
})

describe('the slide of rows that move', () => {
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', os)
  })

  it.each(['ios', 'android'])('is there on %s', async platform => {
    setOS(platform)
    const { result } = await renderHook(() => useListMetrics(undefined))
    expect(result.current.listCellTransition).toBeInstanceOf(Function)
  })

  // Reanimated runs no custom transition there: it plays its own for one, on every row at any time,
  // so a chat opened with its rows sliding in over each other.
  it('is left out on the web', async () => {
    setOS('web')
    const { result } = await renderHook(() => useListMetrics(undefined))
    expect(result.current.listCellTransition).toBeUndefined()
  })
})

describe('following the newest message', () => {
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', os)
  })

  // The list takes an `on` that is there but undefined for "on nothing", so a sent message stayed
  // out of sight below the last row.
  it('names what the list follows on the web', async () => {
    setOS('web')
    const { result } = await renderHook(() => useListMetrics(undefined))
    expect(result.current.maintainScrollAtEnd.on)
      .toEqual({ dataChange: true, itemLayout: true, footerLayout: true, layout: true })
  })

  it.each(['ios', 'android'])('leaves the height of an open list to the frame around it on %s', async platform => {
    setOS(platform)
    jest.useFakeTimers()
    const { result } = await renderHook(() => useListMetrics(undefined))
    expect(result.current.maintainScrollAtEnd.on).toMatchObject({ dataChange: true, layout: true })
    await act(() => {
      result.current.onLayoutList({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 700 } } } as LayoutChangeEvent)
    })
    await act(() => {
      jest.advanceTimersByTime(1000)
    })
    expect(result.current.maintainScrollAtEnd.on).toMatchObject({ dataChange: true, layout: false })
    jest.useRealTimers()
  })
})
