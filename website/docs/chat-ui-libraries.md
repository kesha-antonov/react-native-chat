---
title: "React Native chat UI libraries compared"
sidebar_label: "Chat UI libraries compared"
sidebar_position: 4.5
description: "React Native chat UI libraries compared in December 2026: this library, Gifted Chat, Stream, CometChat, Sendbird and Flyer Chat. Who each one fits."
head_title: "React Native Chat UI Libraries Compared (2026)"
keywords: ["react native chat ui", "react native chat library", "gifted chat alternative", "stream chat react native"]
---

Updated 28.12.2026. Versions, dates and licenses are from npm and GitHub on that day.

React Native chat libraries come in two kinds. A UI library draws the chat and leaves the server to you: `@kesha-antonov/react-native-chat`, or Gifted Chat in an app that already has it. An SDK of a chat service brings the server too, for a monthly price: Stream, CometChat or Sendbird. Choose the kind first, the library second.

We make the first library in the table, and Stream sponsors our open source work. So check what matters to you at the links.

## The table

| Library | Kind | Version and date | License | State |
|---|---|---|---|---|
| [@kesha-antonov/react-native-chat](https://github.com/kesha-antonov/react-native-chat) | UI, your server | 7.8.0, 26.12.2026 | MIT | Active |
| [react-native-gifted-chat](https://github.com/FaridSafi/react-native-gifted-chat) | UI, your server | 3.6.0, 20.11.2026 | MIT | Maintenance mode, no new features |
| [@flyerhq/react-native-chat-ui](https://github.com/flyerhq/react-native-chat-ui) | UI, your server | 1.4.3, 24.10.2021 | Apache-2.0 | Not maintained, says its README |
| [stream-chat-expo, stream-chat-react-native](https://github.com/GetStream/stream-chat-react-native) | SDK of the Stream service | 10.7.1, 26.12.2026 | Stream's own | Active |
| [@cometchat/chat-uikit-react-native](https://github.com/cometchat/cometchat-uikit-react-native) | SDK of the CometChat service | 5.8.0, 09.12.2026 | CometChat's terms | Active |
| [@sendbird/uikit-react-native](https://github.com/sendbird/sendbird-uikit-react-native) | SDK of the Sendbird service | 3.12.11, 10.11.2026 | Sendbird's own | Active |

## Your server or a service

| Question | UI library | Chat service |
|---|---|---|
| Who stores the messages | You | The service |
| Real time, push, search, moderation | You build or connect them | Part of the service, depends on the plan |
| Price | Free, you pay for your server | A plan by monthly active users: [Stream](https://getstream.io/chat/pricing/), [CometChat](https://www.cometchat.com/pricing), [Sendbird](https://sendbird.com/pricing/chat) |
| Time to a working chat with a server | Longer | Shorter |
| Changing your mind later | The server stays | Messages have to be moved |

Take a service when chat between people is needed soon, nobody on the team wants to run a real-time server, and the price per user fits. Take a UI library when you have a server already, when the messages may not leave it, or when the chat is with your own bot or AI model.

## UI libraries

### @kesha-antonov/react-native-chat

Our library, a continuation of Gifted Chat. It has a long-press menu, reactions, replies, voice and video notes, streaming AI replies, a chat list and themes, and runs on iOS, Android and the web.

What to know before you take it: it needs React Native 0.82, React 19 and Expo SDK 55 or newer, and four native packages next to it. It is younger than Gifted Chat and has fewer users: 40642 npm downloads in the last month against 399040. It has no server, no push and no storage.

### react-native-gifted-chat

The library most tutorials and answers are about. MIT, works with Expo and the web, and sets no lowest version of React Native. It has replies, reactions, quick replies and statuses. The author of this page maintains it too. It is in maintenance mode: streaming AI messages and new features go to the library above.

If it works in your app, there is no hurry to leave it. For a new app take the successor. Moving over is mostly renames: [Migrating from Gifted Chat](./migration.md).

### @flyerhq/react-native-chat-ui

A clean UI for any server, with an open source Firebase part next to it. The last version is from October 2021, and the README asks to fork it or to look for an alternative. Not for a new app.

## SDKs of chat services

### Stream

`stream-chat-expo` for Expo and `stream-chat-react-native` for other apps: 465291 and 87515 downloads in the last month. Channels, threads, reactions and attachments, all connected to the Stream server. Version 10 needs React Native 0.79 and Expo SDK 53. The components work only with the service. There is a free plan for small teams, its conditions are in the [README](https://github.com/GetStream/stream-chat-react-native#free-for-makers).

### CometChat

A UI kit for its service, with an [Expo guide](https://www.cometchat.com/docs/ui-kit/react-native/expo-integration). Its packages include one for calls, so look at it when you need chat and calls together. 34579 downloads in the last month. The free plan is for development.

### Sendbird

A UI kit for the Sendbird service, with React Native 0.65 as the lowest version, the oldest among the three. 257983 downloads in the last month.

## How to choose in five minutes

1. Do you want to run the server? No: compare Stream, CometChat and Sendbird by the price for your number of users
2. Is there a Gifted Chat in the app already? Keep it, or move to its successor when you need what is new
3. Is it a chat with an AI model? Take a UI library, the messages come from your server anyway. See [Streaming AI messages](./streaming-ai-messages.md)
4. Is the design far from a messenger? Look at how much can be replaced. Sometimes a `FlatList` of your own is less work
5. Build one screen with the first choice and try it on an old Android phone with a long chat

## What we did not compare

We did not measure speed, and we did not build the same app with every service. Downloads show how common a package is, not how good it is: one app builds many times.

## Questions

### What is the best chat library for React Native?

For your own server and a new app: `@kesha-antonov/react-native-chat`, which is our own. For a chat with the server included: Stream, CometChat or Sendbird, depending on the price and the features you need.

### Is react-native-gifted-chat still maintained?

Yes, but only maintained. The last version is 3.6.0 of 20.11.2026, and its README says that new features go to `@kesha-antonov/react-native-chat`.

### Which chat libraries work with Expo?

This library, Gifted Chat, Stream through `stream-chat-expo`, CometChat, and Sendbird, whose package lists Expo modules among its peers. When a library needs a native package that Expo Go does not have, make a development build.
