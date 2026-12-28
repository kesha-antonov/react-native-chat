---
title: "Build a chat screen in React Native and Expo"
sidebar_label: "Tutorial: chat screen"
sidebar_position: 3.5
description: "Build a React Native chat app screen with Expo step by step: messages, sending with a status, WebSocket updates, history, typing and photos."
head_title: "React Native Chat App: Build a Chat Screen in Expo"
keywords: ["react native chat", "react native chat app", "expo chat"]
---

Updated 28.12.2026. Checked with version 7.8.0 and Expo SDK 58.

To build a chat screen in React Native, keep an array of messages in state, render it with a chat component, and connect three things to your server: a request that sends a message, a request that loads the history, and a WebSocket that brings new messages. The component draws bubbles, the composer and the keyboard movement. The server stays yours.

This tutorial takes an empty Expo app to a working screen. The code is TypeScript and can be copied file by file.

| Step | You get |
|---|---|
| 1 to 2 | A chat on the screen, messages live in memory |
| 3 to 4 | Messages go to the server and come back to other people |
| 5 | Older messages load on scroll |
| 6 | Typing, photos, dark theme |

## 1. Create the app and install

```bash
npx create-expo-app@latest my-chat
cd my-chat
npx expo install @kesha-antonov/react-native-chat react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

The library needs React Native 0.82, React 19 and Expo SDK 55 or newer. SDK 55 and 56 take one more step, and so does a project without Expo: see [Installation](./installation.md).

## 2. Put a chat on the screen

Start with local state, to see it work before there is a server:

```tsx
// first-chat.tsx
import { useCallback, useState } from 'react'
import { Chat, IMessage } from '@kesha-antonov/react-native-chat'

const ME = { _id: 1, name: 'Anna' }

export default function FirstChat () {
  const [messages, setMessages] = useState<IMessage[]>([
    { _id: 'hello', text: 'Hi, how is it going?', createdAt: new Date(), user: { _id: 2, name: 'Max' } },
  ])

  const onSend = useCallback((sent: IMessage[]) => {
    setMessages(previous => Chat.append(previous, sent))
  }, [])

  return <Chat messages={messages} onSend={onSend} user={ME} />
}
```

Three rules explain most first mistakes:

- The array is sorted from new to old. `Chat.append` puts the new message first
- A message is yours when its `user._id` equals the `_id` in the `user` prop. `1` and `'1'` are different
- `Chat` fills its parent, so the parent needs `flex: 1`. A screen of Expo Router has it already

You do not need a `KeyboardAvoidingView` around it, the composer follows the keyboard by itself. If your header is transparent, make it opaque for this screen with `headerTransparent: false`, or iOS 26 blurs the messages under it.

## 3. Describe the server

The chat does not know your server, so one small file translates between them. Here the server has two addresses and a WebSocket:

```ts
// api.ts
import { IMessage } from '@kesha-antonov/react-native-chat'

const API = 'https://example.com/rooms'

/** How the server stores a message */
interface ServerMessage {
  id: string
  text: string
  sentAt: string
  author: { id: number; name: string }
}

export type RoomEvent =
  | { type: 'message'; message: ServerMessage }
  | { type: 'typing'; userId: number }

export function toChat (message: ServerMessage): IMessage {
  return {
    _id: message.id,
    text: message.text,
    createdAt: new Date(message.sentAt),
    user: { _id: message.author.id, name: message.author.name },
    sent: true,
  }
}

export async function loadMessages (roomId: string, before?: IMessage): Promise<IMessage[]> {
  const query = before ? `?before=${encodeURIComponent(String(before._id))}` : ''
  const response = await fetch(`${API}/${roomId}/messages${query}`)
  if (!response.ok) throw new Error(`Loading failed: ${response.status}`)
  const messages: ServerMessage[] = await response.json()
  return messages.map(toChat)
}

export async function sendMessage (roomId: string, message: IMessage): Promise<void> {
  const response = await fetch(`${API}/${roomId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: message._id, text: message.text }),
  })
  if (!response.ok) throw new Error(`Sending failed: ${response.status}`)
}

/** Calls `onOpen` after every connect, also after a lost network. Returns a function that closes */
export function listen (roomId: string, onEvent: (event: RoomEvent) => void, onOpen: () => void) {
  let socket: WebSocket
  let timer: ReturnType<typeof setTimeout>
  let isClosed = false

  const connect = () => {
    socket = new WebSocket(`${API.replace('https', 'wss')}/${roomId}/live`)
    socket.onopen = onOpen
    socket.onmessage = event => onEvent(JSON.parse(event.data))
    socket.onclose = () => {
      if (!isClosed) timer = setTimeout(connect, 3000)
    }
  }
  connect()

  return () => {
    isClosed = true
    clearTimeout(timer)
    socket.close()
  }
}
```

The app makes the `id` and the server keeps it. So the message you have just sent and its copy from the WebSocket are the same message, and a request repeated after a bad connection does not make a second one.

## 4. Send with a status and receive

A messenger shows your message at once, with a clock until the server has it:

```tsx
// room.tsx
import { useCallback, useEffect, useRef, useState } from 'react'
import { Chat, IMessage } from '@kesha-antonov/react-native-chat'
import { listen, loadMessages, sendMessage, toChat } from './api'

const ME = { _id: 1, name: 'Anna' }

const newId = () => `${ME._id}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

/** Adds messages that are not there yet, newest first */
function merge (current: IMessage[], incoming: IMessage[]) {
  const byId = new Map(current.map(message => [message._id, message]))
  for (const message of incoming) byId.set(message._id, { ...byId.get(message._id), ...message, pending: false })
  return [...byId.values()].sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
}

export function Room ({ roomId }: { roomId: string }) {
  const [messages, setMessages] = useState<IMessage[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [hasEarlier, setHasEarlier] = useState(true)
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const setStatus = useCallback((id: IMessage['_id'], status: Partial<IMessage>) => {
    setMessages(current => current.map(message => (message._id === id ? { ...message, ...status } : message)))
  }, [])

  const onSend = useCallback((sent: IMessage[]) => {
    setMessages(current => Chat.append(current, sent.map(message => ({ ...message, pending: true }))))
    for (const message of sent)
      sendMessage(roomId, message)
        .then(() => setStatus(message._id, { pending: false, sent: true }))
        .catch(() => setStatus(message._id, { pending: false, isFailed: true }))
  }, [roomId, setStatus])

  const loadEarlier = useCallback(async () => {
    setIsLoading(true)
    try {
      const page = await loadMessages(roomId, messages.at(-1))
      setHasEarlier(page.length > 0)
      setMessages(current => merge(current, page))
    }
    catch {
      // Stays available, the next try may work
    }
    finally {
      setIsLoading(false)
    }
  }, [roomId, messages])

  useEffect(() => {
    const catchUp = () => {
      loadMessages(roomId)
        .then(page => setMessages(current => merge(current, page)))
        .catch(() => {})
    }
    const close = listen(roomId, event => {
      clearTimeout(typingTimer.current)
      setIsTyping(event.type === 'typing' && event.userId !== ME._id)
      if (event.type === 'message') setMessages(current => merge(current, [toChat(event.message)]))
      else typingTimer.current = setTimeout(() => setIsTyping(false), 4000)
    }, catchUp)

    return () => {
      clearTimeout(typingTimer.current)
      close()
    }
  }, [roomId])

  return (
    <Chat
      messages={messages}
      onSend={onSend}
      user={ME}
      messageIdGenerator={newId}
      isTyping={isTyping}
      loadEarlierMessagesProps={{
        isAvailable: hasEarlier && messages.length > 0,
        isLoading,
        onPress: loadEarlier,
        isInfiniteScrollEnabled: true,
      }}
    />
  )
}
```

The newest page is loaded after every connect. A WebSocket brings only what happens while it is open, so without this the messages sent during a break never appear.

`pending` draws the clock, `sent` one check, `received` two, and `isFailed` a red badge. Set `received` when your server says that the other person has read the message.

## 5. Load the history

It is in the code above already: `loadEarlierMessagesProps`. With `isInfiniteScrollEnabled` the next page loads when the user scrolls to the top. On the web that is not supported yet, and a button does the same.

Ask the server for messages before a given one and not for "page 3": new messages move the pages, and some would come twice or not at all.

## 6. Photos, a dark theme and the rest

Most extras turn on when their package is installed, for example photos from the library:

```bash
npx expo install expo-image-picker expo-media-library expo-clipboard
```

The picked photo comes to `onSend` as a message with a local `image`. Upload the file, then send the message with its address. All packages are in [Optional peers](./installation.md#optionalpeers).

- Dark theme: the chat follows the system. `colorScheme` and `appearance` change that, see [Theming](./theming.md)
- Reactions: [Emoji reactions](./emoji-reactions.md)
- Answers of an AI model, word by word: [Streaming AI messages](./streaming-ai-messages.md)
- The screen before this one: [Chat list](./chat-list.md)

## Before you ship

- Check on the server who may read and write in the room. The `user` in the app only chooses the side of the bubble
- Keep the last messages on the phone, for example in SQLite, so that the chat opens without a network
- Send push notifications for a closed app: the system stops the WebSocket in the background
- Try the screen on a real Android phone with a long conversation and the keyboard open

## Questions

### Do I need Firebase for a chat in React Native?

No. Anything that stores messages and tells the app about new ones will do: Firebase, Supabase, Rails, your own server. Only the file `api.ts` changes. If you want the server as a service, see [Chat UI libraries compared](./chat-ui-libraries.md).

### Can I write the screen without a library?

Yes. An inverted `FlatList` and a `TextInput` make a simple chat. The long part comes later: the keyboard on both platforms, long lists, statuses, photos, links and right-to-left text.

### Does it work on the web?

Yes, through react-native-web. The differences are in [Platform notes](./platform-notes.md).
