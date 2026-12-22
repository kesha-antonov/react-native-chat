import { act, renderHook } from '@testing-library/react-native'

import { AnimatedListProps } from '../MessagesContainer/types'
import { useListMetrics } from '../MessagesContainer/useListMetrics'
import { IMessage } from '../Models'

type ListProps = AnimatedListProps<IMessage>
const INFO = { elapsedTimeInMs: 1 }

describe('the first draw of the message list', () => {
  it('stays close to the screen until the list has loaded', async () => {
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
    const wide = { drawDistance: 500 } as ListProps
    const { result } = await renderHook(() => useListMetrics(wide))
    expect(result.current.drawDistance).toBe(51)
    await act(() => result.current.onLoad(INFO))
    expect(result.current.drawDistance).toBe(500)

    const narrow = { drawDistance: 10 } as ListProps
    const { result: small } = await renderHook(() => useListMetrics(narrow))
    expect(small.current.drawDistance).toBe(10)
  })
})
