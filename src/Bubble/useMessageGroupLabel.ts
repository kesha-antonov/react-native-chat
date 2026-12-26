import { Platform } from 'react-native'

import { MessageStatusKind } from '../components/MessageStatus'
import { useLabels } from '../hooks/useLabels'
import { IMessage } from '../Models'
import { BubbleProps } from './types'

/**
 * Who wrote a message and how far it got, for screen readers on the web: the side a bubble sits
 * on, its color and its ticks say it only to the eye.
 *
 * It names the group around the bubble, which is read on entering it, so what is inside is still
 * read on its own. iOS and Android have no such group: there a label takes the content's place.
 */
export function useMessageGroupLabel<TMessage extends IMessage> (
  { currentMessage, user }: BubbleProps<TMessage>,
  status: MessageStatusKind | null
) {
  const labels = useLabels()
  if (Platform.OS !== 'web' || !currentMessage)
    return null

  const isOwn = user != null && currentMessage.user?._id === user._id
  const statusLabel = status && {
    pending: labels.statusSending,
    sent: labels.statusSent,
    read: labels.statusRead,
    failed: labels.statusFailed,
  }[status]
  const label = [isOwn ? labels.chatListYou : currentMessage.user?.name, statusLabel].filter(Boolean).join(', ')
  return label ? { role: 'group' as const, 'aria-label': label } : null
}
