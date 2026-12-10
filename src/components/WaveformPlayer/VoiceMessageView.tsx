import React from 'react'
import { View } from 'react-native'

import { useThemedStyles } from '../../hooks/useTheme'
import { clampProgress } from '../mediaTransfer'
import { TranscribeButton, TranscriptionText } from '../TranscribeButton'
import { formatVoiceDuration, voiceContentWidth } from '../voiceWaveform'
import { createLeftStyles, createRightStyles } from './styles'
import { VoiceButton } from './VoiceButton'
import { VoiceMessageLayout } from './VoiceMessageLayout'
import { VoiceWaveform } from './VoiceWaveform'

export interface VoiceMessageViewProps {
  position?: 'left' | 'right'
  waveform?: ArrayLike<number>
  duration?: number
  currentTime?: number
  isPlaying?: boolean
  isUnread?: boolean
  isDisabled?: boolean
  onPress?: () => void
  onSeek?: (seconds: number) => void
  accessibilityLabel?: string
  control?: React.ReactNode
  timeAccessory?: React.ReactNode
  transcription?: {
    isOpen: boolean
    isLoading?: boolean
    onPress: () => void
    accessibilityLabel?: string
    renderContent: (color: string) => React.ReactNode
  }
}

export function VoiceMessageView ({
  position = 'left',
  waveform,
  duration = 0,
  currentTime,
  isPlaying = false,
  isUnread = false,
  isDisabled = false,
  onPress,
  onSeek,
  accessibilityLabel,
  control,
  timeAccessory,
  transcription,
}: VoiceMessageViewProps) {
  const styles = useThemedStyles(position === 'right' ? createRightStyles : createLeftStyles)
  return (
    <VoiceMessageLayout
      styles={styles}
      width={voiceContentWidth(duration, position === 'right')}
      isUnread={isUnread}
      timeLabel={formatVoiceDuration(currentTime ?? duration)}
      timeAccessory={timeAccessory}
      control={control === undefined
        ? (
          <VoiceButton
            icon={isPlaying ? 'pause' : 'play'}
            label={accessibilityLabel ?? (isPlaying ? 'pause' : 'play')}
            onPress={onPress}
            isDisabled={isDisabled || !onPress}
            progress={0}
            isViewOnce={false}
            hasViewOnceStarted={false}
            styles={styles}
          />
        )
        : control}
      waveform={(
        <View style={styles.waveform}>
          <VoiceWaveform
            waveform={waveform}
            color={styles.colors.borderColor}
            playedColor={styles.colors.backgroundColor}
            progress={duration > 0 ? clampProgress((currentTime ?? 0) / duration) : 0}
            onSeek={onSeek && !isDisabled && duration > 0 ? fraction => onSeek(fraction * duration) : undefined}
          />
        </View>
      )}
      transcriptionButton={transcription && (
        <TranscribeButton
          isOpen={transcription.isOpen}
          isLoading={!!transcription.isLoading}
          onPress={transcription.onPress}
          color={String(styles.playCircle.backgroundColor)}
          accessibilityLabel={transcription.accessibilityLabel}
        />
      )}
      transcription={transcription && (
        <View style={[styles.transcription, transcription.isOpen && styles.metaSpacer]}>
          <TranscriptionText isOpen={transcription.isOpen} color={styles.transcriptionColor.color}>
            {transcription.isOpen ? transcription.renderContent(styles.transcriptionColor.color) : null}
          </TranscriptionText>
        </View>
      )}
    />
  )
}
