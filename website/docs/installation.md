---
title: "Installation"
sidebar_label: "Installation"
sidebar_position: 3
description: "Requirements (React Native 0.82+, React 19, Expo SDK 55+) and install steps for Expo and bare React Native projects, plus the optional peer packages."
head_title: "Install React Native Chat in Expo and Bare React Native"
keywords: ["react-native-chat install"]
---

## 📋 Requirements {#requirements}

| React Native | React | iOS | Android | Expo | TypeScript |
|---|---|---|---|---|---|
| >= 0.82.0 | >= 19 | >= 15.1 | API 24+ (7.0) | SDK 55+ | >= 5.0 (optional) |

The chat runs on the versions Expo SDK 57 and 58 install. SDK 55 and 56 need a newer `react-native-keyboard-controller`:

| Expo SDK | React Native | `react-native-gesture-handler` | `react-native-reanimated` | `react-native-keyboard-controller` |
|---|---|---|---|---|
| 58 | 0.88 | 3.3 | 4.7 | 1.22 |
| 57 | 0.86 | 2.32 | 4.5 | 1.21.9 |
| 56 | 0.85 | 2.31 | 4.3 | 1.21.9 (the SDK installs 1.21.6) |
| 55 | 0.83 | 2.30 | 4.2 | 1.21.9 (the SDK installs 1.20.7) |

The oldest supported versions are `react-native-gesture-handler` 2.30 and `react-native-keyboard-controller` 1.21.7; gesture-handler 3 works too. On React Native 0.88 use gesture-handler 3, or 2.33.1 and newer: 2.32 does not compile there on iOS.

One thing looks different on Expo SDK 57 and older: with `react-native-reanimated` older than 4.7, messages that make room for a new one or for a reaction jump to their place instead of sliding there.

---


## 📦 Installation {#installation}

### Expo Projects {#expoprojects}

```bash
npx expo install @kesha-antonov/react-native-chat react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

On Expo SDK 55 and 56, `npx expo install` picks a `react-native-keyboard-controller` older than 1.21.7, and the chat crashes on it. Install a newer one by hand, tell Expo not to ask for the older one, and rebuild the app:

```bash
npx expo install react-native-keyboard-controller@~1.21.9
```

```json
{ "expo": { "install": { "exclude": ["react-native-keyboard-controller"] } } }
```

The second block goes into `package.json`.

### Bare React Native Projects {#barereactnativeprojects}

<details>
<summary><strong>Three steps</strong></summary>

**1.** Install the packages. Reanimated 4 also needs `react-native-worklets`; leave it out on Reanimated 3:

```bash
yarn add @kesha-antonov/react-native-chat react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

```bash
npm install --save @kesha-antonov/react-native-chat react-native-reanimated react-native-worklets react-native-gesture-handler react-native-safe-area-context react-native-keyboard-controller
```

**2.** Add the worklets Babel plugin as the last entry in `babel.config.js` - `react-native-worklets/plugin` on Reanimated 4, `react-native-reanimated/plugin` on Reanimated 3 - following the [react-native-reanimated installation guide](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/getting-started/).

**3.** Install iOS pods, then **rebuild the native app** (`npx react-native run-ios` / `run-android`) and restart Metro with `--reset-cache`. every peer above ships native code, so reloading the JS bundle alone is not enough:

```bash
npx pod-install
```

</details>

### Optional peers {#optionalpeers}

Every feature below turns itself on when its package is installed and stays hidden when it is not - there is nothing to configure. `getChatCapabilities()` reports what the current install can do, e.g. to build UI that matches the chat's. In development, a feature that was asked for but cannot work (say `audioRecording={{ isEnabled: true }}` without `expo-audio`) logs one hint.

| Package | Feature | `getChatCapabilities()` key |
|---|---|---|
| `expo-clipboard` or `@react-native-clipboard/clipboard` | "Copy" in the long-press menu | `clipboard` |
| `expo-haptics` | Haptic ticks (long-press, swipe-to-reply, recording) | `haptics` |
| `expo-blur` | Blurred backdrop behind the menu and the round video recorder | `blur` |
| `react-native-svg` | Lucide icons and vector rings | `svg` |
| `expo-audio` | Voice playback and hold-to-record voice notes | `audioPlayback`, `voiceRecording` |
| `react-native-audio-api` | Voice waveforms, resume and trim | `waveform` |
| `expo-video` | Inline video and round video notes | `videoPlayback` |
| `react-native-vision-camera` 5 | In-chat round video capture | `roundVideoCapture` |
| `expo-image-picker` | System camera fallback for video notes | `videoRecording` |
| `react-native-streamdown` | Rich streaming markdown | `markdown` |
| `@lodev09/react-native-true-sheet` | Native attachment sheet. An app that also builds for web needs `@radix-ui/react-dialog` and `@radix-ui/react-presence` with it | `nativeSheet` |
| `expo-media-library` | The attachment menu's photo grid | `mediaLibrary` |
| `expo-image-picker` | The attachment menu's system photo picker and camera | `imagePicker` |
| `expo-document-picker` | The attachment menu's File tab | `documentPicker` |
| `expo-location` | The attachment menu's Location tab | `location` |
| `expo-sharing` | Opening a received file in the share sheet (otherwise `Linking`) | `sharing` |
| `@react-native-async-storage/async-storage` | Emoji recents and skin tones kept across launches | `persistentEmojiRecents` |
| `expo-image` | Gallery thumbnails straight from the photo library | - |
