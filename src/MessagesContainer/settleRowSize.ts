import { PixelRatio, Platform } from 'react-native'

// Legend List keeps sizes in eighths of a point, so two sizes a pixel apart are up to this much more.
const ROUNDING = 1 / 8 + 0.01

/**
 * Stops a row whose height goes back and forth by one pixel (#91).
 *
 * A row whose height is not a whole number of pixels is drawn a pixel taller or shorter depending on
 * where it starts. The list leaves a change of one pixel alone, but measures it from the height it
 * keeps, rounded to an eighth of a point. At some densities (2.5 and 3.5, now and then 2.625) that is
 * more than a pixel away in both directions: each height moved the rows, the move gave the other
 * height, and the chat trembled for as long as it was open.
 *
 * Called as the list reports a new height. The height it keeps becomes the one on screen, in whole
 * pixels, and the way back is one pixel again, which the list leaves alone.
 */
export function settleRowSize (
  sizes: Map<string, number> | undefined,
  { itemKey, previous, size }: { itemKey: string, previous: number, size: number }
) {
  // The web list keeps whole points.
  if (Platform.OS === 'web' || sizes?.get(itemKey) !== size)
    return
  if (Math.abs(size - previous) <= 1 / PixelRatio.get() + ROUNDING)
    sizes.set(itemKey, PixelRatio.roundToNearestPixel(size))
}
