import { Platform } from 'react-native'
import { renderHook } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'

import { useScrollInStep } from '../MessagesContainer/useScrollInStep'

const runtime = globalThis as unknown as { _updateProps?: jest.Mock }

/** Scrolls a list on iOS, where the UI thread sees the list's node as the ref's `value`. */
const scrollOnIOS = async (node: object | undefined, ...offsets: number[]) => {
  jest.replaceProperty(Platform, 'OS', 'ios')
  const { result } = await renderHook(() => useScrollInStep({ value: node } as never))
  offsets.forEach(offset => result.current(offset))
}

describe('useScrollInStep on iOS', () => {
  beforeEach(() => {
    runtime._updateProps = jest.fn()
  })
  afterEach(() => {
    delete runtime._updateProps
    jest.restoreAllMocks()
  })

  it('marks the offset as an animated prop, so it replaces the one the list opened with, and sends it', async () => {
    const setNativeProps = jest.spyOn(Reanimated, 'setNativeProps').mockImplementation(() => {})
    const node = {}
    await scrollOnIOS(node, 1057)
    expect(runtime._updateProps).toHaveBeenCalledTimes(1)
    expect(runtime._updateProps).toHaveBeenCalledWith([{
      shadowNodeWrapper: node,
      updates: { contentOffset: { x: 0, y: 1057 } },
      isAnimatedProps: true,
    }])
    expect(setNativeProps).toHaveBeenCalledWith(expect.anything(), { contentOffset: { x: 0, y: 1057 } })
  })

  it('makes a change of the same offset sent twice', async () => {
    await scrollOnIOS({}, 1057, 1057)
    const [{ updates }] = runtime._updateProps!.mock.calls[1][0]
    expect(updates.contentOffset.y).toBeCloseTo(1057.01)
  })

  // As in Reanimated 4.1, where the ref is only a function on the UI thread.
  it('still sends it when the ref does not tell the node', async () => {
    const setNativeProps = jest.spyOn(Reanimated, 'setNativeProps').mockImplementation(() => {})
    await scrollOnIOS(undefined, 1057)
    expect(runtime._updateProps).not.toHaveBeenCalled()
    expect(setNativeProps).toHaveBeenCalledWith(expect.anything(), { contentOffset: { x: 0, y: 1057 } })
  })
})
