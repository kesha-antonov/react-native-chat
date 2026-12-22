import { useSyncExternalStore } from 'react'
import { useLocalSearchParams } from 'expo-router'

import ChatScreen from '@/components/chat-list/ChatScreen'

const subscribe = () => () => {}

export default function ChatRoute () {
  const { id } = useLocalSearchParams<{ id: string }>()
  // The web build writes one page for every id, with no chat in it. The browser has to begin with
  // the same empty page; everywhere else the chat is there from the first render.
  const isHydrated = useSyncExternalStore(subscribe, () => true, () => false)
  if (!isHydrated)
    return null
  return <ChatScreen key={id} id={id} />
}
