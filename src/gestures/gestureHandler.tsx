import React from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import * as GestureHandler from 'react-native-gesture-handler'
import { setGestureState } from 'react-native-reanimated'

/**
 * The parts of gesture-handler 3 that version 2 does not have. Expo SDK 57 and older install
 * version 2 (#75), which describes the same gestures with builders. With version 3 these are its
 * own hooks and components, untouched.
 *
 * Take them from here, never from the package. The hooks keep their names: the worklets plugin
 * finds the callbacks to run on the UI thread by the name of the hook they are given to.
 */
const isVersion3 = typeof (GestureHandler as { usePanGesture?: unknown }).usePanGesture === 'function'

// On their own, so that the worklets below take two numbers along and not the whole package.
const { ACTIVE, FAILED } = GestureHandler.State

type EndCallback = (event: object) => void
type Builder = Record<string, (value: unknown) => unknown>

// What version 2 calls differently; every other option has a builder method of its own name.
const RENAMED: Record<string, string> = {
  testID: 'withTestId',
  onActivate: 'onStart',
  onDeactivate: 'onEnd',
  onTouchesCancel: 'onTouchesCancelled',
}

/** Version 2 tells a cancelled gesture with a second argument, version 3 with `event.canceled`. */
const withCanceled = (callback: EndCallback) => (event: object, isSuccess: boolean) => {
  'worklet'
  callback({ ...event, canceled: !isSuccess })
}

const configure = <TGesture extends object>(gesture: TGesture, config: object) => {
  for (const [name, value] of Object.entries(config)) {
    if (value === undefined)
      continue
    const isEnd = name === 'onDeactivate' || name === 'onFinalize'
    ;(gesture as unknown as Builder)[RENAMED[name] ?? name](isEnd ? withCanceled(value) : value)
  }
  return gesture
}

const builders = {
  usePanGesture: (config: object) => configure(GestureHandler.Gesture.Pan(), config),
  useTapGesture: (config: object) => configure(GestureHandler.Gesture.Tap(), config),
  useLongPressGesture: (config: object) => configure(GestureHandler.Gesture.LongPress(), config),
  usePinchGesture: (config: object) => configure(GestureHandler.Gesture.Pinch(), config),
  useCompetingGestures: (...gestures: GestureHandler.GestureType[]) => GestureHandler.Gesture.Race(...gestures),
  useExclusiveGestures: (...gestures: GestureHandler.GestureType[]) => GestureHandler.Gesture.Exclusive(...gestures),
  GestureStateManager: {
    activate: (handlerTag: number) => {
      'worklet'
      setGestureState(handlerTag, ACTIVE)
    },
    fail: (handlerTag: number) => {
      'worklet'
      setGestureState(handlerTag, FAILED)
    },
  },
  Touchable: PressableTouchable,
}

export const {
  usePanGesture,
  useTapGesture,
  useLongPressGesture,
  usePinchGesture,
  useCompetingGestures,
  useExclusiveGestures,
  GestureStateManager,
  Touchable,
} = (isVersion3 ? GestureHandler : builders) as typeof GestureHandler

interface PressableTouchableProps extends Omit<GestureHandler.PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>
  underlayColor?: string
  activeScale?: number
}

/** `Touchable` for version 2: the color and the scale come with the press instead of fading in. */
function PressableTouchable ({ style, underlayColor, activeScale, ...props }: PressableTouchableProps) {
  return (
    <GestureHandler.Pressable
      {...props}
      style={({ pressed }) => [
        style,
        pressed && !!underlayColor && { backgroundColor: underlayColor },
        pressed && !!activeScale && { transform: [{ scale: activeScale }] },
      ]}
    />
  )
}
