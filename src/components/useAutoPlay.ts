import { RefObject, useContext, useEffect, useRef } from 'react'
import { LiftedPlaybackContext, MediaPlaybackContext } from './mediaPlayback'

/**
 * `autoPlay` on a message's media: calls `play` once, when the media is first ready.
 *
 * Once per message for the life of the chat, not once per mount: the list unmounts a row that
 * scrolls away, and a note that started again each time its row came back would talk over
 * whatever is playing. Outside a `Chat`, or without a message id, it is once per mount. Media
 * the user has already started (`hasStarted`) is left alone, and so is the long-press copy of
 * a message, which only mirrors its original.
 */
export function useAutoPlay (
  enabled: boolean | undefined,
  isReady: boolean,
  play: () => void,
  messageId: string | number | undefined,
  hasStarted?: RefObject<boolean>
) {
  const controller = useContext(MediaPlaybackContext)
  const isLifted = !!useContext(LiftedPlaybackContext)
  const attempted = useRef(false)
  useEffect(() => {
    if (!enabled || !isReady || isLifted || attempted.current)
      return

    attempted.current = true
    const isFirst = !controller || messageId == null || controller.takeAutoPlay(messageId)
    if (isFirst && !hasStarted?.current)
      play()
  }, [enabled, isReady, isLifted, play, messageId, controller, hasStarted])
}
