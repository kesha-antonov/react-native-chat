import { RefObject, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { usePlaylistEntry } from './mediaPlayback'

/**
 * What a voice note reports as it plays, shared by the waveform player and the expo-audio
 * fallback. `markStarted`: an incoming unread note counts as read the moment it starts, and the
 * dot goes before the app has updated `isMediaUnread`. `notifyEnded`: the note reached its end
 * on its own (never a pause, a seek or a stop), so the chat moves on to the next note and
 * `onPlaybackEnded` is called.
 */
export function useVoicePlaybackEvents (
  messageId: string | number | undefined,
  isUnread: boolean,
  markReadRef: RefObject<() => void>,
  playNext: () => void,
  onPlaybackEnded?: () => void
) {
  const [isHeard, setIsHeard] = useState(false)
  const heardRef = useRef(false)
  const endedRef = usePlaylistEntry(messageId, playNext)
  const callbackRef = useRef(onPlaybackEnded)
  useLayoutEffect(() => {
    callbackRef.current = onPlaybackEnded
  })

  const markStarted = useCallback(() => {
    if (isUnread && !heardRef.current) {
      heardRef.current = true
      setIsHeard(true)
      markReadRef.current()
    }
  }, [isUnread, markReadRef])

  const notifyEnded = useCallback(() => {
    endedRef.current()
    callbackRef.current?.()
  }, [endedRef])

  return { isUnread: isUnread && !isHeard, markStarted, notifyEnded }
}
