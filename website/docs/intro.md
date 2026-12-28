---
title: "React Native Chat"
sidebar_label: "Introduction"
sidebar_position: 1
description: "React Native chat UI for Expo, iOS, Android and web: messages, reactions, replies, voice notes and streaming AI. The successor to react-native-gifted-chat."
slug: "/"
head_title: "React Native Chat UI: Expo, Web, Streaming AI Messages"
keywords: ["react native chat", "react native chat ui", "gifted chat alternative", "streaming ai chat react native"]
---

React Native Chat is a chat UI for React Native and Web, with streaming AI messages, emoji reactions and swipe to reply. It is a maintained alternative to Gifted Chat: the successor to `react-native-gifted-chat`, with the same `IMessage`, mostly the same props and a few renamed exports. Coming from it? See the [migration guide](./migration.md), with a command for the renames.

```bash
npx expo install @kesha-antonov/react-native-chat react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

<p align="center">
  <video autoplay muted loop playsinline width="300" height="673" poster="/react-native-chat/media/showcase.jpg" aria-label="Chat list, photo viewer, reactions, swipe-to-reply, emoji keyboard, photo attachments, a voice note, a streamed AI reply and swipe-to-archive">
    <source src="/react-native-chat/media/showcase.mp4" type="video/mp4" />
  </video>
</p>

## ✨ Features {#features}

<div class="chat-showcase">
<p align="center">
  <video muted loop playsinline preload="none" width="760" height="600" poster="/react-native-chat/media/features-light.jpg" aria-label="A chat with an assistant, opened on a big waving emoji and quick replies: a long press adds a heart reaction, a swipe quotes the message in the composer, the reply is sent and its ticks turn to read, the assistant's answer streams in word by word with a link preview, a held mic sends a voice note, a round video note is filmed and sent, a photo is picked from the attachment sheet, then the same chat switches to the dark theme. Beside it, the features list and the other built-in features">
    <source media="(prefers-color-scheme: light)" src="/react-native-chat/media/features-light.mp4" type="video/mp4" />
    <source src="/react-native-chat/media/features-dark.mp4" type="video/mp4" />
  </video>
</p>
</div>

- 💬 **[Chat list](./chat-list.md)** - the list of chats with search, selection actions, archive, swipe to archive and draggable pinned chats; plug in your backend
- 🌗 **[Dark mode & theming](./theming.md)** - full light/dark token system, switchable at runtime
- 🤖 **[Streaming AI messages](./streaming-ai-messages.md)** - token-by-token replies with a typing caret and stop control
- 😀 **[Emoji reactions](./emoji-reactions.md)** - long-press picker and reaction pills
- ⌨️ **[Emoji keyboard](./whats-new.md#emojikeyboardandattachmentmenu)** - a full emoji panel in the keyboard's place, with search, recents and skin tones
- 📎 **[Attachment menu](./whats-new.md#emojikeyboardandattachmentmenu)** - photo grid with numbered selection and a caption, files and location
- 🎥 **[Video & audio messages](./whats-new.md)** - real inline playback, with a tappable fallback
- 🖼️ **[Photo viewer](./props.md#messagebubblescontent)** - tap a photo, then swipe through every photo in the chat; pinch or double-tap to zoom
- 🎙️ **[Voice & video recording](./whats-new.md)** - hold-to-record voice and round video notes, on once their peers are installed
- 👋 **[Empty chat greeting](./props.md#messagesmessagecontainer)** - a "No messages here yet..." card with a tap-to-send 👋
- 😍 **[Big emoji](./theming.md)** - emoji-only messages drop the bubble and draw large
- 🔵 **[Unread bar](./props.md#messagesmessagecontainer)** - "Unread Messages" above the first unread message, opened scrolled to it
- 🔗 **[Link previews](./props.md#messagebubblescontent)** - a web page block under the text
- ☑️ **[Multi-select](./props.md#messagebubblescontent)** - "Select" in the long-press menu: check circles, Copy / Forward / Delete bar
- 📍 **[Location messages](./whats-new.md)** - map card that opens the system maps app
- ↩️ **[Swipe to reply](./reply-to-messages.md)** - reply preview and message threading
- 📋 **[Long-press actions](./guides.md#messageactionslongpresscontextmenu)** - a context menu beside the finger, with a reactions bar
- ⚡ **[Quick replies](./props.md#quickreplies)** - bot-style reply buttons
- 🔗 **[Smart link parsing](./guides.md#smartlinkparsing)** - URLs, emails, phones, hashtags, mentions
- 👤 **[Avatars](./props.md#avatars)** - user initials or custom images
- ✍️ **[Typing indicator](./props.md#typingindicator)** - show when someone is typing
- ⏮️ **[Load earlier messages](./props.md#loadearliermessages)** - pagination and infinite scroll
- ⬇️ **[Scroll to bottom](./props.md#scrolltobottom)** - quick jump back to the latest
- ✅ **[Message status](./guides.md#messagestatus)** - ticks for sent, delivered and read
- 💬 **[System messages](./props.md#systemmessages)** - in-line notifications
- 🌍 **[Localized dates & i18n](./guides.md#localizationi18n)** - Day.js dates, translated UI strings
- ⌨️ **[Keyboard handling](./props.md#keyboardlayout)** - smart avoidance on every platform
- 🎨 **[Fully customizable](./props.md)** - override any component with your own
- 📱 **[Expo](./installation.md#installation)** & 🌐 **[Web](./platform-notes.md#webreactnativeweb)** - works with Expo and react-native-web
- 📝 **[TypeScript](./guides.md#typescript)** - complete definitions, generic over your message type

Actively maintained, New Architecture ready, built for the latest Reanimated / Gesture Handler.

<p align="center">
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/chat-list-light.png" alt="Chat list with unread badges, pins, mutes and swipe-to-archive" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/group-chat-light.png" alt="Group chat with names, avatars, a photo, a file, a reply and reactions" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/group-chat-dark.png" alt="The same group chat in the dark theme" />
</p>

<p align="center">
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/emoji-keyboard.png" alt="Built-in emoji keyboard in place of the system keyboard" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/attachment-sheet.png" alt="Attachment menu with the photo grid, two photos picked and a caption field" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/link-preview-big-emoji.png" alt="Link preview cards and an emoji-only message shown large" />
</p>

<p align="center">
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/chat-list-dark.png" alt="Chat list in the dark theme" />
</p>

---


## Quick start {#quickstart}

```bash
npx expo install @kesha-antonov/react-native-chat react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

```jsx
import { useCallback, useState } from 'react'
import { Chat } from '@kesha-antonov/react-native-chat'

export function Example () {
  const [messages, setMessages] = useState([
    {
      _id: 1,
      text: 'Hello developer',
      createdAt: new Date(),
      user: { _id: 2, name: 'John Doe' },
    },
  ])

  const onSend = useCallback((newMessages = []) => {
    setMessages(previous => Chat.append(previous, newMessages))
  }, [])

  return <Chat messages={messages} onSend={onSend} user={{ _id: 1 }} />
}
```

That is the whole setup - everything below is optional. A chat with a server, statuses and history, step by step: [Build a chat screen](./build-a-chat-screen.md).
