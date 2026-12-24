import { Platform } from 'react-native'
import { Easing, Keyframe } from 'react-native-reanimated'

/**
 * The library's motion vocabulary (docs/ARCHITECTURE.md, rule 7). The curves are the
 * platform's own, so a component names the curve it means instead of copying its numbers.
 */

/** `cubic-bezier(0.25, 0.1, 0.25, 1)`: the default ease. */
export const EASE_DEFAULT = Easing.bezier(0.25, 0.1, 0.25, 1)
/** `cubic-bezier(0.23, 1, 0.32, 1)`: a fast start that settles softly, for things arriving. */
export const EASE_OUT_QUINT = Easing.bezier(0.23, 1, 0.32, 1)
/** `cubic-bezier(0, 0, 0.58, 1)`: ease-out. */
export const EASE_OUT = Easing.bezier(0, 0, 0.58, 1)
/** `cubic-bezier(0.42, 0, 1, 1)`: ease-in, for things leaving. */
export const EASE_IN = Easing.bezier(0.42, 0, 1, 1)
/** `cubic-bezier(0.42, 0, 0.58, 1)`: ease-in-out. */
export const EASE_BOTH = Easing.bezier(0.42, 0, 0.58, 1)
/** `cubic-bezier(0.199, 0.011, 0.279, 0.91)`: list items making way and layout changes. */
export const EASE_LAYOUT = Easing.bezier(0.199, 0.011, 0.279, 0.91)
/** A quadratic ease-out, the platform's `DecelerateInterpolator`. */
export const DECELERATE = Easing.out(Easing.quad)

/** The platform's `OvershootInterpolator(tension)`: runs past the end and settles back. */
export const overshoot = (tension: number) => (t: number) => {
  'worklet'
  const s = t - 1
  return s * s * ((tension + 1) * s + tension) + 1
}

/**
 * A `Keyframe` for an `entering` prop; none on web. There Reanimated ends a keyframe entrance by
 * fixing the element at the spot it is in, for good: the send button stayed where it had come up
 * while the field grew and shrank, and could end up off the screen.
 */
export const entrance = (keyframe: InstanceType<typeof Keyframe>) => Platform.OS === 'web' ? undefined : keyframe

/**
 * Whether the rows of a Legend List can slide to their new place (its `itemLayoutAnimation`). Reanimated before
 * 4.7 (Expo SDK 57 and older) holds back the move of a row until its slide starts, and forgets it when
 * the transition is taken off the row in between, as the list does for every scroll: the row then
 * stays where it was, over its neighbours. There the rows go to their new place at once.
 */
export function canRowsSlide (reanimated: string | undefined) {
  const [major, minor] = (reanimated ?? '0.0').split('.').map(Number)
  return major > 4 || (major === 4 && minor >= 7)
}
