import { useCallback } from 'react'
import { Platform } from 'react-native'
import Animated, { AnimatedRef, scrollTo, setNativeProps, useSharedValue } from 'react-native-reanimated'

// Reanimated's own call, on the UI thread, behind animated styles and props.
declare const global: {
  _updateProps?: (operations: { shadowNodeWrapper: unknown, updates: object, isAnimatedProps: boolean }[]) => void
}

/**
 * A scroll, for the UI thread, that lands in the frame of whatever else changes with it there.
 *
 * On iOS it goes as a prop, which iOS animates together with the keyboard, and which comes in one piece
 * with the room at the list's end: a scroll command stops at the room there was before.
 */
export function useScrollInStep (scrollRef: AnimatedRef<Animated.ScrollView>) {
  const lastProp = useSharedValue(-1)
  return useCallback((offset: number) => {
    'worklet'

    if (Platform.OS !== 'ios') {
      scrollTo(scrollRef, 0, offset, false)
      return
    }
    // The same value twice in a row is no change to React Native, wherever the list has been meanwhile.
    const y = offset === lastProp.get() ? offset + 0.01 : offset
    lastProp.set(y)
    // Since 4.7.2 Reanimated hands what `setNativeProps` sent back to React as a style once it has
    // settled. The list's own `contentOffset`, which it opened with, then won on React's next update,
    // and the list jumped there. Marked as an animated prop, the offset takes the place of that one.
    // (Older versions need no mark, and in some of them the ref has no `value` here.)
    const shadowNodeWrapper = (scrollRef as unknown as { value?: unknown }).value
    if (shadowNodeWrapper)
      global._updateProps?.([{ shadowNodeWrapper, updates: { contentOffset: { x: 0, y } }, isAnimatedProps: true }])
    setNativeProps(scrollRef, { contentOffset: { x: 0, y } })
  }, [scrollRef, lastProp])
}
