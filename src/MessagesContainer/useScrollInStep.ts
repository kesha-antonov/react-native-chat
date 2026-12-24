import { useCallback } from 'react'
import { Platform } from 'react-native'
import Animated, { AnimatedRef, scrollTo, setNativeProps, useSharedValue } from 'react-native-reanimated'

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
    setNativeProps(scrollRef, { contentOffset: { x: 0, y } })
  }, [scrollRef, lastProp])
}
