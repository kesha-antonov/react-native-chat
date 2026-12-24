import { act, renderHook } from '@testing-library/react-native'

import { ListState, useFollowingEnd } from '../MessagesContainer/listState'

/** Stands in for the list's state: says whether it follows its end, and when that changes. */
const createList = (isFollowingEnd: boolean) => {
  const listeners = new Set<(value: boolean) => void>()
  const state = {
    isFollowingEnd,
    listen: (type: string, callback: (value: boolean) => void) => {
      if (type === 'isFollowingEnd')
        listeners.add(callback)
      return () => {
        listeners.delete(callback)
      }
    },
  }
  return {
    listState: () => state as unknown as ListState,
    listeners,
    change: (value: boolean) => act(async () => listeners.forEach(listener => listener(value))),
  }
}

describe('whether the list goes to its newest message by itself', () => {
  it('starts as the list says once it is laid out', async () => {
    const { listState } = createList(true)
    const { result, rerender } = await renderHook(
      ({ isListLaidOut }: { isListLaidOut: boolean }) => useFollowingEnd(isListLaidOut, listState),
      { initialProps: { isListLaidOut: false } }
    )
    expect(result.current.get()).toBe(false)
    await rerender({ isListLaidOut: true })
    expect(result.current.get()).toBe(true)
  })

  it('follows the list until it is gone', async () => {
    const list = createList(true)
    const { result, unmount } = await renderHook(() => useFollowingEnd(true, list.listState))
    await list.change(false)
    expect(result.current.get()).toBe(false)
    await list.change(true)
    expect(result.current.get()).toBe(true)
    await unmount()
    expect(list.listeners.size).toBe(0)
  })
})
