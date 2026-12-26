import React, { useState } from 'react'
import { AccessibilityActionEvent, I18nManager, LayoutChangeEvent, View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import { useTapGesture } from '../../gestures/gestureHandler'
import { useIsRTL } from '../../hooks/useIsRTL'
import { clampProgress } from '../mediaTransfer'
import { PRESS_HOLD_MS } from '../messagePress'
import { barCountForWidth, barHeight, levelsFromWaveform } from '../voiceWaveform'
import { Bars } from './Bars'
import { barStyles } from './styles'

/** One step of a screen reader's increment or decrement. */
const SEEK_STEP = 0.05
const SEEK_ACTIONS = [{ name: 'increment' as const }, { name: 'decrement' as const }]

export interface VoiceWaveformProps {
  /**
   * The levels to draw, as in `IMessage.waveform`: 0..1, or 5-bit 0..31 values. Resampled to
   * as many bars as the width fits; a flat line without it.
   */
  waveform?: ArrayLike<number>
  /** The bars. */
  color: string
  /** The played part, drawn over the bars up to `progress`. Nothing is drawn as played without it. */
  playedColor?: string
  /** How much has played, 0..1. */
  progress?: number
  /**
   * A tap on the waveform, as the fraction (0..1) of the note to seek to. Makes the waveform
   * tappable; it then needs a `GestureHandlerRootView` above it, which `Chat` provides.
   */
  onSeek?: (fraction: number) => void
  /** Read by screen readers on a seekable waveform. Default `'seek'`. */
  accessibilityLabel?: string
}

interface TrackProps {
  heights: number[]
  color: string
  playedColor: string | undefined
  width: number
  fraction: number
  isRTL: boolean
}

const Track = ({ heights, color, playedColor, width, fraction, isRTL }: TrackProps) => (
  // The played part grows from the side the note starts on, which the chat's direction sets.
  <View pointerEvents='none' style={{ direction: isRTL ? 'rtl' : 'ltr' }}>
    <Bars heights={heights} color={color} />
    {!!playedColor && width > 0 && fraction > 0 && (
      <View style={[barStyles.clip, { left: undefined, start: 0, width: width * fraction }]}>
        <View style={[barStyles.clipContent, { start: 0, width }]}>
          <Bars heights={heights} color={playedColor} />
        </View>
      </View>
    )}
  </View>
)

interface SeekableProps {
  width: number
  fraction: number
  isRTL: boolean
  onSeek: (fraction: number) => void
  onLayout: (event: LayoutChangeEvent) => void
  accessibilityLabel: string
  children: React.ReactNode
}

const Seekable = ({ width, fraction, isRTL, onSeek, onLayout, accessibilityLabel, children }: SeekableProps) => {
  // A gesture-handler tap, not a `Pressable`: inside a message, on Android, a real finger's
  // touch can be taken from React Native's responder before release. It fails past the message
  // long-press hold, so a long press opens the menu without seeking.
  const tapGesture = useTapGesture({
    maxDuration: PRESS_HOLD_MS,
    testID: 'voice-waveform-seek',
    runOnJS: true,
    onDeactivate: event => {
      if (event.canceled || width <= 0)
        return

      // `x` is from the view's left edge whatever the direction.
      const tapped = clampProgress(event.x / width)
      onSeek(isRTL ? 1 - tapped : tapped)
    },
  })

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const { actionName } = event.nativeEvent
    if (actionName === 'increment')
      onSeek(clampProgress(fraction + SEEK_STEP))
    else if (actionName === 'decrement')
      onSeek(clampProgress(fraction - SEEK_STEP))
  }

  return (
    // On the web the browser keeps the vertical scroll: this only taps.
    <GestureDetector gesture={tapGesture} touchAction='pan-y'>
      <View
        accessible
        accessibilityRole='adjustable'
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
        accessibilityActions={SEEK_ACTIONS}
        onAccessibilityAction={onAccessibilityAction}
        onLayout={onLayout}
      >
        {children}
      </View>
    </GestureDetector>
  )
}

/**
 * A voice note's waveform on its own, for a custom audio bubble or a player outside the chat:
 * the same bars `MessageAudio` draws, with the played part in `playedColor`. It draws what it
 * is given and plays nothing; with `onSeek` a tap reports where to seek. `progress` is a plain
 * prop, so each change re-renders the waveform: update it a few times a second, not per frame.
 */
export function VoiceWaveform ({
  waveform,
  color,
  playedColor,
  progress,
  onSeek,
  accessibilityLabel = 'seek',
}: VoiceWaveformProps) {
  const [width, setWidth] = useState(0)
  // The chat's own direction inside a `Chat`, the system's outside one.
  const isChatRTL = useIsRTL()
  const isRTL = isChatRTL || I18nManager.isRTL
  const fraction = clampProgress(progress)
  const heights = levelsFromWaveform(waveform, barCountForWidth(width)).map(barHeight)
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)
  const track = (
    <Track heights={heights} color={color} playedColor={playedColor} width={width} fraction={fraction} isRTL={isRTL} />
  )

  if (!onSeek)
    return <View onLayout={onLayout}>{track}</View>

  return (
    <Seekable
      width={width}
      fraction={fraction}
      isRTL={isRTL}
      onSeek={onSeek}
      onLayout={onLayout}
      accessibilityLabel={accessibilityLabel}
    >
      {track}
    </Seekable>
  )
}
