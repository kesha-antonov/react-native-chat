import { useCallback, useInsertionEffect, useMemo, useRef } from 'react'
import { renderDefaultExpandedPicker } from '../emoji/defaultExpandedPicker'
import { IMessage, User } from '../Models'
import { ChatProps } from './types'

/**
 * A group is any chat with more than one other sender; avatars and sender names show
 * only there.
 */
export function useIsGroupChat<TMessage extends IMessage> (
  messages: TMessage[],
  userId: string | number | undefined,
  isGroupChatProp: boolean | undefined
) {
  return useMemo(() => {
    if (isGroupChatProp !== undefined)
      return isGroupChatProp

    const others = new Set<string | number>()
    for (const message of messages) {
      if (message.system || !message.user || message.user._id === userId)
        continue

      others.add(message.user._id)
      if (others.size > 1)
        return true
    }
    return false
  }, [isGroupChatProp, messages, userId])
}

/** The senders of the messages by id, each as in their newest message, and the chat's user. */
function collectUsers (messages: IMessage[], isInverted: boolean, user: Partial<User>) {
  const byId = new Map<string | number, User>()
  for (const message of messages)
    if (message.user && !(isInverted && byId.has(message.user._id)))
      byId.set(message.user._id, message.user)
  if (user?._id != null)
    byId.set(user._id, user as User)
  return byId
}

/** The app's `reactions`, with the defaults filled in that rows need to show them. */
export function useResolvedReactions<TMessage extends IMessage> ({
  reactions,
  messages,
  isInverted,
  user,
  isGroupChat,
}: {
  reactions: ChatProps<TMessage>['reactions']
  messages: TMessage[]
  isInverted: boolean
  user: Partial<User>
  isGroupChat: boolean
}) {
  // Who reacted, for the avatars in a reaction pill: the senders of the loaded messages and you.
  // Read through a ref, so the lookup itself never changes and no row re-renders for it, and
  // built when a pill first asks: most updates change nobody, and walk the whole history.
  const sourceRef = useRef({ messages, isInverted, user })
  const usersRef = useRef<{ source: object, byId: Map<string | number, User> } | null>(null)
  useInsertionEffect(() => {
    sourceRef.current = { messages, isInverted, user }
  }, [messages, isInverted, user])
  const getUserFromMessages = useCallback((id: string | number) => {
    const source = sourceRef.current
    if (usersRef.current?.source !== source)
      usersRef.current = { source, byId: collectUsers(source.messages, source.isInverted, source.user) }
    return usersRef.current.byId.get(id)
  }, [])

  // Reactions turn on by themselves once the app can apply them.
  // The expand button opens the built-in emoji grid unless the app passes its own (or `null`).
  return useMemo(() => reactions
    ? {
      ...reactions,
      isEnabled: reactions.isEnabled ?? !!reactions.onReactionPress,
      getUser: reactions.getUser ?? getUserFromMessages,
      isGroupChat,
      renderExpandedPicker: reactions.renderExpandedPicker === undefined
        ? renderDefaultExpandedPicker
        : reactions.renderExpandedPicker,
    }
    : undefined
  , [reactions, getUserFromMessages, isGroupChat])
}
