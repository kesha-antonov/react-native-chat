---
title: "Troubleshooting"
sidebar_label: "Troubleshooting"
sidebar_position: 18
description: "Fixes for common problems: Cannot read property 'Chat' of undefined, a message list blurred on iOS 26, a TextInput hidden on Android, and short how-tos."
keywords: ["react native chat troubleshooting"]
---

<details>
<summary><strong>"Cannot read property 'Chat' of undefined"</strong></summary>

This means the package threw while it was being loaded, so the import came back empty. The real cause is the **first** error in the Metro log or red box, logged before this one - almost always a native peer that is missing or out of sync with the installed app:

- `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler` and `react-native-keyboard-controller` are native modules. After installing or upgrading any of them, rebuild the app (`npx expo run:ios`, `npx expo prebuild`, or `pod install` + a native build) - reloading the JS bundle is not enough.
- In Expo, install them with `npx expo install` so the versions match your SDK. A plain `npm install` pulls the latest releases, which Expo Go and an existing dev build may not include, and Reanimated throws a version-mismatch error on import.
- In bare React Native, check the worklets Babel plugin is in `babel.config.js` (see [Bare React Native Projects](./installation.md#barereactnativeprojects)), then restart Metro with `--reset-cache`.

</details>

<details>
<summary><strong>"usePanGesture is not a function", "useTapGesture is not a function"</strong></summary>

Versions 6.0.0 to 7.6.0 of the chat need `react-native-gesture-handler` 3, and Expo SDK 57 and older install version 2. Update the chat: 7.7.0 and newer run on both.

If you installed version 3 by hand to get past this, you can go back to the version your SDK expects: remove `react-native-gesture-handler` from `expo.install.exclude` in `package.json`, run `npx expo install --fix`, and rebuild the app.

</details>

<details>
<summary><strong>"Element type is invalid" from ReanimatedScrollBridge when a chat opens</strong></summary>

`react-native-keyboard-controller` is older than 1.21.7. Expo SDK 55 and 56 install such a version: see [Expo projects](./installation.md#expoprojects) for how to get a newer one, then rebuild the app.

</details>

<details>
<summary><strong>The whole message list is blurred on iOS 26</strong></summary>

The chat sits under a transparent navigation header - Expo Router 58's default is a transparent Liquid Glass header the screen scrolls under. iOS 26 then blurs scroll content beneath the header with a scroll edge effect, so the messages under the header are blurred. Give the chat screen an opaque header:

```tsx
<Stack.Screen name='chat' options={{ headerTransparent: false }} />
```

</details>

<details>
<summary><strong>TextInput is hidden on Android</strong></summary>

Make sure you have `android:windowSoftInputMode="adjustResize"` in your `AndroidManifest.xml`. See [Android configuration](./platform-notes.md#android) above.

</details>

<details>
<summary><strong>How to set Bubble color for each user?</strong></summary>

See [this issue](https://github.com/kesha-antonov/react-native-chat/issues/672) for examples.

</details>

<details>
<summary><strong>How to customize InputToolbar styles?</strong></summary>

See [this issue](https://github.com/kesha-antonov/react-native-chat/issues/662) for examples.

</details>

<details>
<summary><strong>How to manually dismiss the keyboard?</strong></summary>

See [this issue](https://github.com/kesha-antonov/react-native-chat/issues/647) for examples.

</details>

<details>
<summary><strong>How to use renderLoading?</strong></summary>

See [this issue](https://github.com/kesha-antonov/react-native-chat/issues/298) for examples.

</details>
