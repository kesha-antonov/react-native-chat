---
title: "Example app"
sidebar_label: "Example app"
sidebar_position: 17
description: "Run the React Native Chat example app on iOS, Android or the web: a small messenger with a chat list built on the defaults. Or try it on Expo Snack."
keywords: ["react native chat example app"]
---

Try it without installing anything in the [Expo Snack playground](https://snack.expo.dev/@kesha-antonov/react-native-chat-playground), which runs in the browser and in Expo Go.

<details>
<summary><strong>Running the demo locally</strong></summary>

The repository includes an example app with two parts. The **Chats** tab is a small messenger built on the defaults: a chat list (unread badges, pinned and muted chats, "typing…" previews, swipe to archive, long-press selection, a compose button) where each chat is a bare `<Chat>` with seeded history, and sending moves the chat to the top and gets a simulated reply. The **Explore** tab has one screen per feature or customization: streaming AI replies, reactions, the long-press menu, media and voice, theming, localization, links, custom rendering, a Slack-style layout, and more.

```bash
git clone https://github.com/kesha-antonov/react-native-chat.git
cd react-native-chat/example
yarn install

npx expo run:ios       # iOS
npx expo run:android   # Android
npx expo start --web   # Web
```

</details>
