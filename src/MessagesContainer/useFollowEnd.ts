import { Platform } from 'react-native'
import Animated, { AnimatedRef, scrollTo, SharedValue, useAnimatedReaction, useSharedValue } from 'react-native-reanimated'

import { followEnd, INITIAL_FOLLOW } from './followEnd'

interface FollowEndOptions {
  /** The list's scroll view, scrolled on the UI thread. */
  scrollRef: AnimatedRef<Animated.ScrollView>
  scrollOffset: SharedValue<number>
  contentHeight: SharedValue<number>
  listHeight: SharedValue<number>
  /** The room the keyboard, or a panel in its place, takes at the bottom of the list. */
  lift: SharedValue<number>
  isKeyboardMoving: SharedValue<boolean>
  /** The list goes to its newest message by itself. */
  isFollowingEnd: SharedValue<boolean>
  /** It goes there with the chat's own animated scroll. One that jumps is never left short of the end. */
  isTakenFurther: boolean
}

/** How near its end a list has to be, of its height, to take up following again: the engine's default. */
const FOLLOW_REACH = 0.1

/**
 * Takes the list the rest of the way to its newest message when its own animated scroll there stops
 * short, because the end moved meanwhile (`followEnd`). Not on the web, where the engine does.
 */
export function useFollowEnd ({
  scrollRef,
  scrollOffset,
  contentHeight,
  listHeight,
  lift,
  isKeyboardMoving,
  isFollowingEnd,
  isTakenFurther,
}: FollowEndOptions) {
  const state = useSharedValue(INITIAL_FOLLOW)
  const isWatching = useSharedValue(false)
  const isEnabled = isTakenFurther && Platform.OS !== 'web'

  useAnimatedReaction(
    () => ({
      offset: scrollOffset.value,
      end: contentHeight.value + lift.value - listHeight.value,
      isFollowing: isEnabled && isFollowingEnd.value,
      isHeldOff: isKeyboardMoving.value,
    }),
    () => {
      // Under way, it is looked at every frame, whether anything has changed or not.
      if (isWatching.get())
        return
      const look = () => {
        const next = followEnd(state.get(), {
          now: Date.now(),
          offset: scrollOffset.get(),
          end: contentHeight.get() + lift.get() - listHeight.get(),
          isFollowing: isEnabled && isFollowingEnd.get(),
          isHeldOff: isKeyboardMoving.get(),
          reach: listHeight.get() * FOLLOW_REACH,
        })
        state.set(next.state)
        isWatching.set(next.isWatching)
        if (next.scrollTo != null)
          scrollTo(scrollRef, 0, next.scrollTo, false)
        if (next.isWatching)
          requestAnimationFrame(look)
      }
      look()
    }
  )
}
