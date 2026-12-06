import React from 'react'
import { Text, View } from 'react-native'

import { UnreadDot } from '../NoteIndicators'
import { WaveformPlayerStyles } from './styles'

interface VoiceMessageLayoutProps {
  styles: WaveformPlayerStyles
  width: number
  control: React.ReactNode
  waveform: React.ReactNode
  timeLabel: string
  isUnread: boolean
  timeAccessory?: React.ReactNode
  transcriptionButton?: React.ReactNode
  transcription?: React.ReactNode
}

export function VoiceMessageLayout ({
  styles,
  width,
  control,
  waveform,
  timeLabel,
  isUnread,
  timeAccessory,
  transcriptionButton,
  transcription,
}: VoiceMessageLayoutProps) {
  return (
    <View style={[styles.container, { width }]}>
      <View style={styles.row}>
        {control}
        <View style={styles.column}>
          <View style={styles.waveformRow}>
            {waveform}
            {transcriptionButton != null && <View style={styles.transcribeSlot}>{transcriptionButton}</View>}
          </View>
          <View style={styles.timeRow}>
            <Text style={styles.time}>{timeLabel}</Text>
            <View style={styles.dotSlot}>
              <UnreadDot isVisible={isUnread} color={styles.colors.backgroundColor} />
            </View>
            {timeAccessory}
          </View>
        </View>
      </View>
      {transcription}
    </View>
  )
}
