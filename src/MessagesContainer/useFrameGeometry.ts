import { useMemo } from 'react'
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated'

/** Where the list's frame (`ListFrame`) is in the space it has. */
export interface FrameGeometry {
  /** The space's height, 0 until it is laid out. */
  available: SharedValue<number>
  /** The frame's own height, 0 while it fills the space. */
  frameHeight: SharedValue<number>
  /** How far the frame goes up with the composer, for a list that is not scrolled for it (`planListLift`). */
  raise: SharedValue<number>
  /** How far the frame is moved, down (+) or up (-), until the list has scrolled by as much. */
  shift: SharedValue<number>
  /**
   * The frame's top edge, counted from the top of the space: above it (-) while the frame is kept
   * tall or goes up with the composer, below it (+) while there is room above. One that fills the
   * space takes what the composer leaves of it.
   */
  top: SharedValue<number>
}

/** The list's rows and its scroll offset count from its frame, what is laid over the list from the space. */
export function useFrameGeometry ({ available, frameHeight, raise }: Pick<FrameGeometry, 'available' | 'frameHeight' | 'raise'>): FrameGeometry {
  const shift = useSharedValue(0)
  const top = useDerivedValue(() =>
    frameHeight.value === 0 ? 0 : available.value - frameHeight.value + shift.value - raise.value)

  return useMemo(
    () => ({ available, frameHeight, raise, shift, top }),
    [available, frameHeight, raise, shift, top]
  )
}
