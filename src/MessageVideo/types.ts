import { RefObject } from 'react'
import { StyleProp, ViewStyle } from 'react-native'
import { IMessage } from '../Models'

export interface InlinePlayerProps {
  uri: string
  autoPlay?: boolean
  messageId?: string | number
  style: StyleProp<ViewStyle>
  videoProps?: object
}

export interface RoundNotePlayerProps {
  uri: string
  autoPlay?: boolean
  videoProps?: object
  videoStyle?: StyleProp<ViewStyle>
  /** Length in seconds, shown under the note. */
  duration?: number
  /**
   * The note this bubble shows now, read as the player unmounts: a note whose file was replaced
   * in the same message stops with its player instead of floating on with the old file.
   */
  sourceRef: RefObject<{ messageId: string | number | undefined, uri: string | undefined }>
  noteSize: number
  playingNoteSize: number
  messageId?: string | number
  isIncoming: boolean
  isMediaUnread?: boolean
  /** Just sent from here: the camera circle flies into it. Read on mount only. */
  animateAppear?: boolean
  /** The message, handed to `mediaPlayback.onTranscribe` and `onViewOnceEnd`. */
  message?: IMessage
  /** Plays a single time (view once). */
  isViewOnce?: boolean
  transcription?: string
}
