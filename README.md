<p align="center">
  <a href="https://www.npmjs.com/package/@kesha-antonov/react-native-chat"><img alt="npm version" src="https://badge.fury.io/js/@kesha-antonov%2Freact-native-chat.svg"/></a>
  <a href="https://www.npmjs.com/package/@kesha-antonov/react-native-chat"><img alt="npm downloads" src="https://img.shields.io/npm/dm/@kesha-antonov%2Freact-native-chat.svg"/></a>
  <a href="https://npm-stat.com/charts.html?package=%40kesha-antonov%2Freact-native-chat&from=2015-01-01"><img alt="total npm downloads" src="https://img.shields.io/endpoint?url=https%3A%2F%2Fkesha-antonov.com%2Fbadges%2Freact-native-chat.json"/></a>
  <a href="https://www.npmjs.com/package/@kesha-antonov/react-native-chat"><img alt="npm downloads (last 18 months)" src="https://img.shields.io/npm/dt/@kesha-antonov%2Freact-native-chat.svg?label=18-months%20downloads"/></a>
  <a href="https://github.com/kesha-antonov/react-native-chat/actions/workflows/main.yml"><img src="https://github.com/kesha-antonov/react-native-chat/actions/workflows/main.yml/badge.svg" alt="build"></a>
  <img src="https://img.shields.io/badge/platforms-iOS%20%7C%20Android%20%7C%20Web-lightgrey.svg" alt="platforms">
  <img src="https://img.shields.io/badge/TypeScript-supported-blue.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/Expo-compatible-000020.svg" alt="Expo compatible">
</p>

<h1 align="center">React Native Chat</h1>

<p align="center">
  Chat UI for React Native, Expo and the web, with streaming AI messages. The most complete one
</p>

<p align="center">
  <img width="300" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/v7.8.0/media/showcase.gif" alt="Chat list, photo viewer, reactions, swipe-to-reply, emoji keyboard, photo attachments, a voice note, a streamed AI reply and swipe-to-archive" />
</p>

<p align="center">
  <strong>Coming from <code>react-native-gifted-chat</code>?</strong> This is its successor -
  same <code>IMessage</code>, mostly the same props, a few renamed exports.
  <br/>
  <a href="docs/MIGRATION.md">Migration guide, with a command for the renames</a>
</p>

<p align="center">
  <strong><a href="https://kesha-antonov.com/react-native-chat">📖 Documentation</a></strong> &nbsp;·&nbsp;
  <a href="https://kesha-antonov.com/react-native-chat/installation">Installation</a> &nbsp;·&nbsp;
  <a href="https://kesha-antonov.com/react-native-chat/build-a-chat-screen">Tutorial</a> &nbsp;·&nbsp;
  <a href="https://kesha-antonov.com/react-native-chat/usage">Usage</a> &nbsp;·&nbsp;
  <a href="https://kesha-antonov.com/react-native-chat/props">Props</a> &nbsp;·&nbsp;
  <a href="https://kesha-antonov.com/react-native-chat/guides">Guides</a>
</p>

<!-- author:start -->
<p align="center">
  <sub>Built and maintained by <a href="https://kesha-antonov.com">Kesha Antonov</a>, React Native lead engineer, <a href="https://kesha-antonov.com/react-native-developer">available for hire</a>. More libraries, apps and case studies on <a href="https://kesha-antonov.com">kesha-antonov.com</a>.</sub>
</p>
<!-- author:end -->

<p align="center">
  <sub>Using it in production? A ⭐ helps other developers find the library.</sub>
</p>

<!-- cryptoc-promo:start -->
<hr />

<h2 align="center">Sponsors</h2>

<p align="center">
  <a href="https://getstream.io/chat/sdk/react-native/?utm_source=github&utm_medium=sponsor&utm_campaign=keshaantonov&utm_term=react-native-chat"><img width="100" height="100" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/getstream-sponsor-logo.png" alt="Stream" /></a>
  <br />
  <a href="https://getstream.io/chat/sdk/react-native/?utm_source=github&utm_medium=sponsor&utm_campaign=keshaantonov&utm_term=react-native-chat"><strong>Stream</strong></a> - React Native Chat SDK
</p>

<hr />
<!-- cryptoc-promo:end -->

<p align="center">
  Your logo here: <a href="https://github.com/sponsors/kesha-antonov">become a sponsor</a> and keep this library maintained. <a href="https://kesha-antonov.com/sponsor">What companies get</a>
</p>

## Quick start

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

That is the whole setup - everything else is optional. Bare React Native projects, optional peers and requirements: [Installation](https://kesha-antonov.com/react-native-chat/installation).

---

## Features

<!-- chat-showcase:start -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/v7.8.0/media/features-light.gif" />
    <img width="760" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/v7.8.0/media/features-dark.gif" alt="A chat with an assistant, opened on a big waving emoji and quick replies: a long press adds a heart reaction, a swipe quotes the message in the composer, the reply is sent and its ticks turn to read, the assistant's answer streams in word by word with a link preview, a held mic sends a voice note, a round video note is filmed and sent, a photo is picked from the attachment sheet, then the same chat switches to the dark theme. Beside it, the features list and the other built-in features" />
  </picture>
</p>
<!-- chat-showcase:end -->

- 💬 **[Chat list](https://kesha-antonov.com/react-native-chat/chat-list)** - the list of chats with search, selection actions, archive, swipe to archive and draggable pinned chats; plug in your backend
- 🌗 **[Dark mode & theming](https://kesha-antonov.com/react-native-chat/theming)** - full light/dark token system, switchable at runtime
- 🤖 **[Streaming AI messages](https://kesha-antonov.com/react-native-chat/streaming-ai-messages)** - token-by-token replies with a typing caret and stop control
- 😀 **[Emoji reactions](https://kesha-antonov.com/react-native-chat/emoji-reactions)** - long-press picker and reaction pills
- ⌨️ **[Emoji keyboard](https://kesha-antonov.com/react-native-chat/whats-new#emojikeyboardandattachmentmenu)** - a full emoji panel in the keyboard's place, with search, recents and skin tones
- 📎 **[Attachment menu](https://kesha-antonov.com/react-native-chat/whats-new#emojikeyboardandattachmentmenu)** - photo grid with numbered selection and a caption, files and location
- 🎥 **[Video & audio messages](https://kesha-antonov.com/react-native-chat/whats-new#voicevideoandlocation)** - real inline playback, with a tappable fallback
- 🖼️ **[Photo viewer](https://kesha-antonov.com/react-native-chat/props#messagebubblescontent)** - tap a photo, then swipe through every photo in the chat; pinch or double-tap to zoom
- 🎙️ **[Voice & video recording](https://kesha-antonov.com/react-native-chat/whats-new#voicevideoandlocation)** - hold-to-record voice and round video notes, on once their peers are installed
- 🔗 **[Link previews](https://kesha-antonov.com/react-native-chat/props#messagebubblescontent)** - a web page block under the text
- ↩️ **[Swipe to reply](https://kesha-antonov.com/react-native-chat/reply-to-messages)** - reply preview and message threading
- 📋 **[Long-press actions](https://kesha-antonov.com/react-native-chat/guides#messageactionslongpresscontextmenu)** - a context menu beside the finger, with a reactions bar
- 🌍 **[Localized dates & i18n](https://kesha-antonov.com/react-native-chat/guides#localizationi18n)** - Day.js dates, translated UI strings
- 🎨 **[Fully customizable](https://kesha-antonov.com/react-native-chat/props)** - override any component with your own
- 📱 **[Expo](https://kesha-antonov.com/react-native-chat/installation)** & 🌐 **[Web](https://kesha-antonov.com/react-native-chat/platform-notes#webreactnativeweb)** - works with Expo and react-native-web
- 📝 **[TypeScript](https://kesha-antonov.com/react-native-chat/guides#typescript)** - complete definitions, generic over your message type

Actively maintained, New Architecture ready, built for the latest Reanimated / Gesture Handler. [All features, with a demo](https://kesha-antonov.com/react-native-chat#features).

### Screenshots

<p align="center">
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/chat-list-light.png" alt="Chat list with unread badges, pins, mutes and swipe-to-archive" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/group-chat-light.png" alt="Group chat with names, avatars, a photo, a file, a reply and reactions" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/reactions-picker.png" alt="Long-press menu with the quick reactions bar" />
</p>

<p align="center">
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/emoji-keyboard.png" alt="Built-in emoji keyboard in place of the system keyboard" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/attachment-sheet.png" alt="Attachment menu with the photo grid, two photos picked and a caption field" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/link-preview-big-emoji.png" alt="Link preview cards and an emoji-only message shown large" />
</p>

<p align="center">
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/chat-list-dark.png" alt="Chat list in the dark theme" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/group-chat-dark.png" alt="The same group chat in the dark theme" />
  &nbsp;
  <img width="200" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/reactions-emoji-browser.png" alt="The expanded reactions grid with search and tabs" />
</p>

## Documentation

The full documentation lives at **[kesha-antonov.com/react-native-chat](https://kesha-antonov.com/react-native-chat)**:

- [Introduction](https://kesha-antonov.com/react-native-chat) - features, quick start and screenshots
- [What's new vs Gifted Chat](https://kesha-antonov.com/react-native-chat/whats-new) - theming in one line, voice, video and location, emoji keyboard, custom icons
- [Installation](https://kesha-antonov.com/react-native-chat/installation) - requirements, Expo and bare React Native, optional peers
- [Migrating from Gifted Chat](https://kesha-antonov.com/react-native-chat/migration) - what to rename, and the codemod
- [Usage and data structure](https://kesha-antonov.com/react-native-chat/usage) - a basic example and the IMessage shape
- [Props reference](https://kesha-antonov.com/react-native-chat/props) - every prop of Chat, by group
- [Guides](https://kesha-antonov.com/react-native-chat/guides) - scroll position, link parsing, long-press menu, i18n, message status, TypeScript, building blocks
- [Chat list](https://kesha-antonov.com/react-native-chat/chat-list) - the list of chats with search, archive and pinned chats
- [Reply to messages](https://kesha-antonov.com/react-native-chat/reply-to-messages) - swipe to reply and the reply preview
- [Streaming AI messages](https://kesha-antonov.com/react-native-chat/streaming-ai-messages) - token by token replies with a caret and a Stop control
- [Emoji reactions](https://kesha-antonov.com/react-native-chat/emoji-reactions) - the quick picker and reaction pills
- [Theming and dark mode](https://kesha-antonov.com/react-native-chat/theming) - appearances, theme tokens, switching at runtime
- [Platform notes](https://kesha-antonov.com/react-native-chat/platform-notes) - Android keyboard, react-native-web, React Strict DOM
- [Security](https://kesha-antonov.com/react-native-chat/security) - how message content is treated as untrusted
- [Performance](https://kesha-antonov.com/react-native-chat/performance) - what to memoize and how to tune the list
- [Testing](https://kesha-antonov.com/react-native-chat/testing) - TEST_ID constants and the layout event
- [Example app](https://kesha-antonov.com/react-native-chat/example-app) - run the demo locally or on Expo Snack
- [Troubleshooting](https://kesha-antonov.com/react-native-chat/troubleshooting) - fixes for common problems
- [Contributing](https://kesha-antonov.com/react-native-chat/contributing) - development setup, questions, authors

Release notes are in [CHANGELOG.md](CHANGELOG.md). Using an AI coding agent? Point it at [llms.txt](llms.txt), a compact integration guide.

## License

[MIT](LICENSE)
