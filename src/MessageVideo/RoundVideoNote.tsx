import React, { useContext, useRef } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'

import { LiftedPlaybackContext } from '../components/mediaPlayback'
import { NotePlayer } from '../components/roundNotePlayers'
import { isFreshOutgoingNote } from '../components/voiceWaveform'
import { IMessage } from '../Models'
import { NOTE_SIZE_RATIO, PLAYING_NOTE_INSET } from './constants'
import { RoundNotePlayer } from './RoundNotePlayer'
import { styles } from './styles'
import { expoVideo } from './videoPlayers'

export interface RoundVideoNoteProps {
  player: Omit<NotePlayer, 'release'> & Required<Pick<NotePlayer, 'status' | 'addListener'>>
  message: IMessage
  position?: 'left' | 'right'
  videoStyle?: React.ComponentProps<typeof RoundNotePlayer>['videoStyle']
  videoProps?: React.ComponentProps<typeof RoundNotePlayer>['videoProps']
  onRequestPlay?: (stop: () => void) => false | (() => void)
  poster?: React.ReactNode
}

export function RoundVideoNote ({ player, message, position = 'left', videoStyle, videoProps, onRequestPlay, poster }: RoundVideoNoteProps) {
  const { width, height } = useWindowDimensions()
  const lifted = useContext(LiftedPlaybackContext)
  const sourceRef = useRef({ messageId: undefined, uri: undefined })
  const shortSide = Math.min(width, height)
  const noteSize = shortSide * NOTE_SIZE_RATIO
  const placement = [styles.container, styles.noteContainer, position === 'right' ? styles.noteRight : styles.noteLeft]
  if (!expoVideo?.VideoView || lifted)
    return poster == null ? null : (
      <View style={[placement, styles.note, { width: noteSize, height: noteSize, borderRadius: noteSize / 2 }, videoStyle]}>
        <View style={StyleSheet.absoluteFill} pointerEvents='none'>{poster}</View>
      </View>
    )

  return (
    <View style={placement}>
      <RoundNotePlayer
        externalPlayer={player}
        onRequestPlay={onRequestPlay}
        poster={poster}
        uri=''
        sourceRef={sourceRef}
        videoProps={videoProps}
        videoStyle={videoStyle}
        duration={message.duration}
        noteSize={noteSize}
        playingNoteSize={shortSide - PLAYING_NOTE_INSET}
        messageId={message._id}
        isIncoming={position === 'left'}
        isMediaUnread={message.isMediaUnread}
        animateAppear={isFreshOutgoingNote(position, message.createdAt)}
        message={message}
        isViewOnce={!!message.isViewOnce}
        transcription={message.transcription}
      />
    </View>
  )
}
