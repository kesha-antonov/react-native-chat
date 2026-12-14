import React, { useContext, useInsertionEffect, useRef } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { MediaCard } from '../components/MediaCard'
import { MEDIA_BUTTON_SIZE, MEDIA_LOADER_BACKGROUND, MEDIA_LOADER_ICON } from '../components/MediaLoader'
import { LiftedPlaybackContext } from '../components/mediaPlayback'
import { transferState } from '../components/mediaTransfer'
import { suppressPressAfterHold } from '../components/messagePress'
import { RadialProgress } from '../components/RadialProgress'
import { VideoNoteMeta } from '../components/VideoNoteOverlay'
import { isFreshOutgoingNote } from '../components/voiceWaveform'
import { useLabels } from '../hooks/useLabels'
import { IMessage, MessageVideoProps } from '../Models'
import { NOTE_SIZE_RATIO, PLAYING_NOTE_INSET } from './constants'
import { ExpoVideoPlayer } from './ExpoVideoPlayer'
import { MirroredInlineVideo, MirroredRoundNote } from './MirroredVideo'
import { RoundNotePlayer } from './RoundNotePlayer'
import { styles } from './styles'
import { isExpoVideoAvailable, isRoundNotePlayerAvailable, videoPlayerKey } from './videoPlayers'
import { VideoTransferOverlay } from './VideoTransferOverlay'

export function MessageVideo<TMessage extends IMessage = IMessage> ({
  currentMessage,
  position = 'left',
  containerStyle,
  videoStyle,
  videoProps,
  autoPlay,
  poster,
  onOpen,
  renderPosterControls,
}: Partial<MessageVideoProps<TMessage>>) {
  const { width, height } = useWindowDimensions()
  const labels = useLabels()
  // Inside a long-press copy: show what the original plays (see `MirroredRoundNote`).
  const lifted = useContext(LiftedPlaybackContext)
  const shortSide = Math.min(width, height)
  const noteSize = shortSide * NOTE_SIZE_RATIO
  const playingNoteSize = shortSide - PLAYING_NOTE_INSET
  const uri = currentMessage?.video
  const messageId = currentMessage?._id
  const isNote = !!currentMessage?.videoNote
  const roundUri = isNote ? uri : undefined
  const sourceRef = useRef({ messageId, uri: roundUri })
  useInsertionEffect(() => {
    sourceRef.current = { messageId, uri: roundUri }
  })

  const isExternal = !isNote && !!onOpen
  const isTransferring = !!transferState(currentMessage)
  if (!currentMessage || (!uri && !isTransferring && !isExternal && poster == null && !renderPosterControls))
    return null

  const noteStyle = { width: noteSize, height: noteSize, borderRadius: noteSize / 2 }
  const messageStyle = [
    styles.container,
    isNote && styles.noteContainer,
    // A note follows its sender's side; hardcoding flex-end detached an
    // incoming note from the left edge of its row.
    isNote && (position === 'right' ? styles.noteRight : styles.noteLeft),
    containerStyle,
  ]

  if (!uri || isExternal) {
    const playControl = isExternal && !isTransferring && (
      <Pressable
        {...suppressPressAfterHold}
        accessibilityRole='button'
        accessibilityLabel={labels.video}
        onPress={() => onOpen(currentMessage)}
        style={[StyleSheet.absoluteFill, styles.noteButton]}
      >
        <RadialProgress icon='play' size={MEDIA_BUTTON_SIZE} color={MEDIA_LOADER_ICON} backgroundColor={MEDIA_LOADER_BACKGROUND} />
      </Pressable>
    )
    const transferControl = <VideoTransferOverlay message={currentMessage} />
    return (
      <View style={messageStyle}>
        <View>
          <View style={[isNote ? [styles.note, noteStyle] : styles.video, videoStyle, styles.poster]}>
            <View style={StyleSheet.absoluteFill} pointerEvents='none' accessibilityElementsHidden importantForAccessibility='no-hide-descendants'>
              {poster}
            </View>
            {renderPosterControls
              ? renderPosterControls({ message: currentMessage, isTransferring, playControl, transferControl })
              : playControl}
          </View>
          {!renderPosterControls && transferControl}
        </View>
        {isNote && (
          <VideoNoteMeta
            duration={currentMessage.duration}
            isWatched={!currentMessage.isMediaUnread}
            isPlaying={false}
            isOutgoing={position === 'right'}
          />
        )}
      </View>
    )
  }

  return (
    <View style={messageStyle}>
      {isExpoVideoAvailable && (!isNote || isRoundNotePlayerAvailable)
        ? isNote
          ? lifted && currentMessage?._id != null
            ? (
              <MirroredRoundNote
                uri={uri}
                videoProps={videoProps}
                videoStyle={videoStyle}
                noteSize={noteSize}
                playingNoteSize={playingNoteSize}
                messageId={currentMessage._id}
                isIncoming={position === 'left'}
                controller={lifted}
              />
            )
            : (
              <RoundNotePlayer
              // A new note in this bubble (the uri changed) gets a fresh player and state
              // rather than inheriting the previous one's.
                key={`${String(currentMessage?._id)}:${uri}`}
                uri={uri}
                autoPlay={autoPlay}
                sourceRef={sourceRef}
                videoProps={videoProps}
                videoStyle={videoStyle}
                duration={currentMessage?.duration}
                noteSize={noteSize}
                playingNoteSize={playingNoteSize}
                messageId={currentMessage?._id}
                isIncoming={position === 'left'}
                isMediaUnread={currentMessage?.isMediaUnread}
                animateAppear={isFreshOutgoingNote(position, currentMessage?.createdAt)}
                message={currentMessage}
                isViewOnce={!!currentMessage?.isViewOnce}
                transcription={currentMessage?.transcription}
              />
            )
          : (
            <View>
              {lifted && videoPlayerKey(currentMessage?._id, uri)
                ? <MirroredInlineVideo uri={uri} style={[styles.video, videoStyle]} videoProps={videoProps} playerKey={videoPlayerKey(currentMessage?._id, uri)!} />
                : <ExpoVideoPlayer messageId={messageId} autoPlay={autoPlay && !currentMessage?.isViewOnce && !currentMessage?.transfer && !currentMessage?.isDownloadRequired} uri={uri} style={[styles.video, videoStyle]} videoProps={videoProps} playerKey={videoPlayerKey(currentMessage?._id, uri)} />}
              {currentMessage && <VideoTransferOverlay message={currentMessage} />}
            </View>
          )
        : <MediaCard kind='video' uri={uri} position={position} style={[isNote && noteStyle, videoStyle]} />}
    </View>
  )
}
