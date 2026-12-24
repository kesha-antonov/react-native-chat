import { act, renderHook } from '@testing-library/react-native'
import { useSharedValue } from 'react-native-reanimated'

import { useFrameGeometry } from '../MessagesContainer/useFrameGeometry'

// The floating date is laid over the space the list has, and the rows are counted from the top of
// the list's frame. The two are not at the same height while the frame is kept as it was.
describe('the top of the rows on screen', () => {
  const topOf = async ({ available, frameHeight, shift = 0, raise = 0 }: { available: number, frameHeight: number, shift?: number, raise?: number }) => {
    const { result, rerender } = await renderHook(() => useFrameGeometry({
      available: useSharedValue(available),
      frameHeight: useSharedValue(frameHeight),
      raise: useSharedValue(raise),
    }))
    await act(async () => result.current.shift.set(shift))
    await rerender({})
    return result.current.top.get()
  }

  it('is that of the space for a frame that fills it', async () => {
    expect(await topOf({ available: 600, frameHeight: 0 })).toBe(0)
    expect(await topOf({ available: 600, frameHeight: 600 })).toBe(0)
  })

  it('is above it for a frame kept taller than its space', async () => {
    expect(await topOf({ available: 540, frameHeight: 600 })).toBe(-60)
  })

  it('is below it for a frame with room above', async () => {
    expect(await topOf({ available: 660, frameHeight: 600 })).toBe(60)
  })

  it('goes with a frame that is moved until the list has scrolled', async () => {
    expect(await topOf({ available: 540, frameHeight: 540, shift: -60 })).toBe(-60)
  })

  it('goes up with a list that the composer moves as a whole', async () => {
    expect(await topOf({ available: 600, frameHeight: 600, raise: 294 })).toBe(-294)
    expect(await topOf({ available: 600, frameHeight: 306, raise: 294 })).toBe(0)
  })

  // An app's own empty state is in the middle of the list: raised as a whole, it went off the top.
  it('stays where it is for an empty list, which has only the space above the composer to fill', async () => {
    expect(await topOf({ available: 600, frameHeight: 0, raise: 294 })).toBe(0)
  })
})
