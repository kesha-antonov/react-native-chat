---
title: "Props reference"
sidebar_label: "Props"
sidebar_position: 6
description: "Every prop of the Chat component by group: core configuration, keyboard and layout, composer, actions, messages, bubbles, avatars, dates, quick replies."
head_title: "React Native Chat Props Reference: Every Prop by Group"
keywords: ["react native chat props"]
---

Every group below is collapsed - open the one you need.

<details>
<summary><strong>Core configuration, refs &amp; theming</strong></summary>

## Core Configuration {#coreconfiguration}

- **`messages`** _(Array)_ - Messages to display, sorted **newest first** (`createdAt` descending): `messages[0]` is the latest one, shown at the bottom. `Chat` keeps the order you pass and does not sort. For an array sorted oldest first, set `isInverted={false}`
- **`user`** _(Object)_ - User sending the messages: `{ _id, name, avatar }`
- **`onSend`** _(Function)_ - Callback when sending a message
- **`messageIdGenerator`** _(Function)_ - Generate an id for new messages. Defaults to a simple random string generator.
- **`locale`** _(String)_ - Locale to localize the dates. You need first to import the locale you need (ie. `require('dayjs/locale/de')` or `import 'dayjs/locale/fr'`)
- **`forceRTL`** _(Bool)_ - Lay the chat out right-to-left (`true`) or left-to-right (`false`). By default it is right-to-left with a right-to-left `locale`, and in an app that is right-to-left itself
- **`colorScheme`** _('light' | 'dark')_ - Force color scheme (light/dark mode). When set to `'light'` or `'dark'`, it overrides the system color scheme. When `undefined`, it uses the system color scheme. Default is `undefined`.
- **`appearance`** _('plain' | 'wallpaper' | 'mono' | 'soft' | `{ light, dark }`)_ - The built-in look to start from, each a complete light and dark theme: `'plain'` (default: a neutral background, white incoming and solid accent outgoing bubbles), `'wallpaper'` (the swirl wallpaper with tails, pale green bubbles by day and a purple-to-blue gradient by night), `'mono'` (black and white, square-ish corners) and `'soft'` (lavender, rounded). Or pass your own pair of themes, e.g. built from `chatAppearances.soft`. `theme` and `darkTheme` are merged on top of it. See [Theming & Dark Mode](./theming.md).
- **`theme`** _(Object)_ - Override the light theme tokens (`colors` / `radii` / `spacing` / `typography` / `avatar` / `sendButton` / `composer` / `voice` / `bubble` / `wallpaper` / `nameColors`). Deep-merged over the `appearance`'s light theme; any subset is allowed. See [Theming & Dark Mode](./theming.md).
- **`renderWallpaper`** _(Function | null)_ - The chat background. With `theme.wallpaper.isEnabled` (the `'wallpaper'` appearance) `Chat` draws a swirl gradient from `theme.wallpaper`, turning one step per message you send; otherwise `theme.colors.background`. Return your own element (an image, `ChatWallpaper` with other props...) to replace it, or pass `null` for the plain `theme.colors.background`.
- **`darkTheme`** _(Object)_ - Same as `theme`, applied when the resolved color scheme is dark (deep-merged over the `appearance`'s dark theme).
- **`icons`** _(Object)_ - Icon override registry. Supply a render function for any built-in icon to replace it (e.g. with `lucide-react-native`). See [Custom icons](./whats-new.md#customiconseglucide).
- **`labels`** _(Object)_ - Override any UI string. See [Localization (i18n)](./guides.md#localizationi18n).

## Refs {#refs}

- **`messagesContainerRef`** _(`LegendListRef`)_ - Ref to the message list, a [Legend List](https://legendapp.com/open-source/list/) ref: `scrollToEnd`, `scrollToKey` (keys are `message.rowKey ?? String(message._id)`), `scrollToIndex`, `getState`. Indexes count from the oldest message
- **`textInputRef`** _(TextInput ref)_ - Ref to the text input
- **`chatRef`** _(`ChatHandle` ref)_ - `chatRef.current.scrollToMessage(id, { animated, viewPosition, isHighlighted })` scrolls to a message, also one far up the history, and with `isHighlighted` flashes it the way a tapped quote does. For a search result or a deep link

</details>

<details>
<summary><strong>Keyboard &amp; layout</strong></summary>

## Keyboard & Layout {#keyboardlayout}

- **`bottomInset`** _(Number)_ - The composer's space for the home indicator; measured by default. Pass it when the host already knows it, e.g. a chat inside a sliding panel whose own inset arrives late. The keyboard covers it as the composer rides up; it is given up while the emoji panel is open
- **`keyboardProviderProps`** _(Object)_ - Props to be passed to the [`KeyboardProvider`](https://kirillzyusko.github.io/react-native-keyboard-controller/docs/api/keyboard-provider) for keyboard handling. No defaults are applied - in particular Chat does **not** set `statusBarTranslucent` / `navigationBarTranslucent`, because on Android those change the *activity window* and the change outlives the chat screen ([#2755](https://github.com/FaridSafi/react-native-gifted-chat/issues/2755)). `react-native-keyboard-controller` turns them on by itself when the app is genuinely edge-to-edge, so there is nothing to set in a normal app.

  Only used when Chat mounts the provider itself. If your app already mounts a `KeyboardProvider` (the setup `react-native-keyboard-controller` recommends - once, at the root), Chat detects it and reuses it instead of nesting a second one, and this prop is ignored. Configure the provider where you mount it.
- **`enableKeyboardProvider`** _(Bool)_ - Render the built-in `KeyboardProvider`; default is `true`. You do **not** need to turn this off just because your app mounts its own provider - that case is detected and reused. Set it to `false` only to opt out completely, e.g. when the provider's edge-to-edge behavior causes layout shift or a header jump on Android/Expo.
- **`enableGestureHandlerRootView`** _(Bool)_ - Render the `GestureHandlerRootView` Chat mounts around itself; default is `true`. Unlike `KeyboardProvider`, an existing one can't be auto-detected - `react-native-gesture-handler` doesn't expose that publicly - so set this to `false` yourself if your app (or a library it uses, e.g. a bottom sheet) already mounts one at the root. Nesting a second one changes the native view hierarchy around the composer, which has been observed to make a rare Fabric/Yoga layout assertion on iOS more likely, especially when Chat is mounted and unmounted while the keyboard is open ([#17](https://github.com/kesha-antonov/react-native-chat/issues/17)).
- **`keyboardAvoidingViewProps`** _(Object)_ - **Deprecated.** Chat no longer wraps itself in a `KeyboardAvoidingView`: the composer and the messages go up with the keyboard together, and no message is laid out again while it moves. Only `keyboardVerticalOffset` is still read, as where the chat starts on screen (see below); the other props are ignored.
- **`isAlignedTop`** _(`boolean | 'auto'`)_ - Where the bubbles sit **while the whole conversation fits on screen**; once it is taller than the list this has no effect. `false` (default) keeps the usual bottom-anchored chat, `true` pins the messages to the top, and `'auto'` pins them to the top while the keyboard is closed and re-anchors them to the bottom while it is open - so a short conversation starts under the header and moves above the keyboard when the composer is focused ([#2736](https://github.com/FaridSafi/react-native-gifted-chat/issues/2736)). Works with either `isInverted` setting.
- **`isInverted`** _(Bool)_ - The order of the `messages` array: `true` (default) for newest first, `false` for oldest first. The latest message is at the bottom either way. With `false`, pass it to `Chat.append(previous, newMessages, false)` and `Chat.prepend(previous, earlierMessages, false)` too

### Understanding `keyboardVerticalOffset` {#understandingkeyboardverticaloffset}

`keyboardVerticalOffset` tells Chat how far down the screen its container starts. Together with the chat's height it gives the space under the chat (a tab bar, say), which the keyboard does not have to cover, and so how far the composer rides up. That distance depends on the navigation header and on anything else you render above the chat.

**You do not normally need to set it.** Chat measures its own position on screen and uses that, so the input toolbar sits on the keyboard whether the chat is full-screen or under a navigation header. The measurement comes from the `SafeAreaProvider` frame and updates on rotation and layout changes.

Pass your own value only to add extra space above the keyboard - it replaces the measured one:

```jsx
<Chat keyboardAvoidingViewProps={{ keyboardVerticalOffset: headerHeight + 16 }} />
```

If you do, sanity-check it on device: a toolbar behind the keyboard means the value is too small, a gap above the keyboard means it is too large. `useHeaderHeight()` is the usual source, but some navigator setups report a value that does not match the header you actually render.

> **Upgrading from 4.1.0 or earlier:** the default used to be `insets.top`, which could not account for a navigation header - so most apps passed `useHeaderHeight()` to compensate. That is no longer needed; drop it and let Chat measure, or the toolbar will float above the keyboard by the header height.

</details>

<details>
<summary><strong>Text input, composer &amp; actions</strong></summary>

## Text Input & Composer {#textinputcomposer}

- **`text`** _(String)_ - Input text; default is `undefined`, but if specified, it will override Chat's internal state. Useful for managing text state outside of Chat (e.g. with Redux). Don't forget to implement `textInputProps.onChangeText` to update the text state.
- **`initialText`** _(String)_ - Initial text to display in the input field
- **`onDraftChange`** _(Function)_ - `(draft: string) => void`, the user's unsent text as it changes (`''` once sent). Editing a message sets the draft aside and brings it back afterwards, without reporting the edited text. Save it with the chat and pass it back as `initialText`
- **`isSendButtonAlwaysVisible`** _(Bool)_ - Always show send button in input text composer, disabled while there is nothing to send. By default it shows only with text when voice or video notes can be recorded (their button takes the slot while the composer is empty), and always when neither can
- **`isAttachButtonAlwaysVisible`** _(Bool)_ - Keep the attachment button (or `renderActions`) in the composer while there is text; default `false`: it steps aside once you type
- **`isTextOptional`** _(Bool)_ - Allow sending messages without text (useful for media-only messages); default `false`. Use with `isSendButtonAlwaysVisible` for media attachments.
- **`isMultiline`** _(Bool)_ - Whether the composer accepts multiple lines; default `true`. With `true` the return key inserts a newline and you send with the send button. Set `false` for a single-line composer whose **return key sends the message** (the keyboard's return key becomes "send" and stays open afterwards).
- **`renderInputToolbar`** _(Component | Function)_ - Custom message composer container
- **`renderComposer`** _(Component | Function)_ - Custom text input message composer
- **`renderSend`** _(Component | Function)_ - Custom send button; you can pass children to the original `Send` component quite easily, for example, to use a custom icon ([example](https://github.com/kesha-antonov/react-native-chat/pull/487))
- **`renderActions`** _(Component | Function)_ - Custom action button on the left of the message composer
- **`renderAccessory`** _(Component | Function)_ - Custom second line of actions below the message composer
- **`emojiKeyboard`** _(Bool | Object)_ - The built-in emoji keyboard behind the composer's emoji button, on by default. It opens in the system keyboard's place at the last keyboard height (200 + the bottom inset before a keyboard was seen) and inserts at the caret, whether or not you control `text`. `false` hides the emoji button. An object configures it: `{ isEnabled?, columns?, categories?, recents?, isSearchEnabled?, renderEmojiKeyboard? }` - `columns` fixes the column count (default: as many 45pt columns as fit); `categories` picks and orders the tabs (`'smileys' | 'animals' | 'food' | 'activities' | 'travel' | 'objects' | 'symbols' | 'flags'`); `recents` is `false` or `{ isEnabled?, storageKey?, isPersisted? }` (persisted through `@react-native-async-storage/async-storage` when installed); `isSearchEnabled` (default `true`); `renderEmojiKeyboard({ onSelect, onBackspace, onClose, height, bottomInset })` draws your own keyboard in the panel. Colors and sizes live in `theme.emojiKeyboard`.
- **`onPressEmoji`** _(Function)_ - Called when the emoji button is pressed, instead of opening the built-in emoji keyboard. Passing it shows the button even with `emojiKeyboard={false}`.
- **`audioRecording`** _(Bool | Object)_ - Hold-to-record voice notes, **on by default when `expo-audio` is installed**; `false` (or `{ isEnabled: false }`) turns them off. An object configures them: `{ isEnabled?, minDurationMs?, maxDurationMs?, isViewOnceEnabled?, onPermissionDenied?, onTooShort?, onError?, onDiscardRecording?, canReleaseAudioSession?, onAudioSessionChange?, canUseAudioSession?, recordingFileName?, isPreviewAtLimitEnabled? }`. `isViewOnceEnabled` shows a view-once toggle above the pause button while a take is locked or paused; a take sent with it on reaches `onSend` with `isViewOnce: true`. `minDurationMs` (default 700) drops takes that long or shorter and calls `onTooShort`; `maxDurationMs` (default 600000) sends the take when reached, or with `isPreviewAtLimitEnabled` stops it into the paused preview to send or delete by hand. A sent take reaches `onSend` as `{ audio, duration, waveform }`: `duration` in whole seconds, and `waveform` the levels the microphone metered (up to 100, in 0..1), which the bubble draws without decoding the file and which you can store with the message. `canUseAudioSession()` is asked before a take starts and while it records: return `false` while the app needs the microphone itself (a call) and a take does not start, and one in progress is dropped. `recordingFileName()` names the file each clip is recorded to (a base name, no extension; a resumed take records several clips, so return a new one each time). A take that is not sent (cancelled, too short, the clips of a resumed take once joined) has its file deleted when `expo-file-system` is installed; `onDiscardRecording(uri)` replaces that deletion with your own, and the file handed to `onSend` is never touched. A take the system pauses (a phone call, the app going to the background) is kept as a paused take to send or resume; a recorder failure drops it and calls `onError`. After a take the audio session is switched back to playback; return `false` from `canReleaseAudioSession()` to leave it as it is, e.g. during a call. `onAudioSessionChange(held)` is called with `true` when a take puts the session into recording mode and with `false` once it is handed back (or left as it is). Requires the optional `expo-audio` peer (and `react-native-audio-api` for the playback waveform); the mic button is hidden when it is absent. A paused take can be resumed when `react-native-audio-api` is installed with FFmpeg (the M4A recordings are joined without re-encoding), and trimmed when `expo-file-system` is installed too; a trimmed take reaches `onSend` as a 16-bit mono WAV at 24kHz, an untrimmed one as the recorder's M4A.
- **`onRecordingTakeChange`** _(Function(`inProgress`))_ - Called with `true` when a voice or round take starts and with `false` when it ends (sent, cancelled, dropped), its preview included; for an app that has to know when the composer is recording, e.g. to hold off its own sounds.
- **`videoRecording`** _(Bool | Object)_ - Round video notes, **on by default when `react-native-vision-camera` is installed**; `false` (or `{ isEnabled: false }`) turns them off. `true` / `{ isEnabled: true }` also offers the system-camera fallback below when vision-camera is missing. An object configures them: `{ isEnabled?, maxDuration?, minDurationMs?, isViewOnceEnabled?, onPermissionDenied?, onTooShort?, onError?, onDiscardRecording?, canUseCapture?, isPreviewBeforeSendEnabled?, targetResolution?, targetBitRate? }`. `maxDuration` is in seconds (default 60); `minDurationMs` (default 800) drops shorter takes and calls `onTooShort`; `isViewOnceEnabled` and `onDiscardRecording` work as in `audioRecording`, for round notes recorded with vision-camera. A take still recording when the app goes to the background is dropped; a previewed one is kept. With `react-native-vision-camera` 5 or newer linked (plus its `react-native-nitro-modules` and `react-native-nitro-image` peers; it has no Expo config plugin, so add `NSCameraUsageDescription`/`NSMicrophoneUsageDescription` and the `CAMERA`/`RECORD_AUDIO` permissions yourself), the record button records a note on the first hold - shared with voice notes when both are enabled, on its own otherwise. Reaching `maxDuration` stops into a preview (sends directly without `expo-video`); `isPreviewBeforeSendEnabled` does the same for every released take, so each note is watched before it is sent. `canUseCapture()` works as `audioRecording.canUseAudioSession`: return `false` to refuse a take and drop the one in progress. `targetResolution` (`{ width, height }`) and `targetBitRate` (bits per second) go to vision-camera's video output when the camera opens. Without vision-camera it falls back to `expo-image-picker`'s system camera, which sends a plain (non-round) video.
- **`mediaPlayback`** _(Object)_ - How voice and round video notes play. `{ isAutoPlayNextEnabled?, playbackRate?, onPlaybackRateChange?, isRoundVideoAutoplayEnabled?, isNowPlayingBarEnabled?, isFloatingRoundNoteEnabled?, onMediaRead?, isNearEar?, onTranscribe?, onViewOnceEnd? }`. `isNowPlayingBarEnabled` (default `true`) shows a "now playing" bar at the top of the chat while a note plays or is paused. `isFloatingRoundNoteEnabled` (default `true`) keeps a round note that is playing or paused going in a small draggable circle over the list once its row scrolls out of view; set it to `false` to stop the note with its row instead. `isAutoPlayNextEnabled` (default `true`) starts the next newer voice or round note in the chat when one plays to its end. The playback speed is shared by every note; `playbackRate` sets it, and `onPlaybackRateChange` reports changes so the app can keep the speed across launches. `isRoundVideoAutoplayEnabled` (default `false`) loops round notes silently in the list instead of holding their first frame. `onMediaRead(message)` is called when an incoming note with `isMediaUnread` starts playing, so the app can mark it listened. `isNearEar` is raise to listen: feed it from the app's proximity sensor, and while it is `true` the current voice or round note plays through the earpiece (restarting if it was under a second in); when it goes back to `false` the note pauses and the speaker route returns. `onTranscribe(message)` shows a transcribe button on voice notes and beside round notes; tapping it calls this, shows a loading outline until the app sets `message.transcription`, then opens the text under the waveform, or in a bubble under the round note (tap again to collapse or expand). `onViewOnceEnd(message)` is called once a view-once note (`isViewOnce`) has played to its end or been stopped after starting, so the app can remove it. A view-once round note carries the "1" marker on its play button, never autoplays or floats, and cannot be scrubbed.
- **`textInputProps`** _(Object)_ - props to be passed to the [`<TextInput>`](https://reactnative.dev/docs/textinput).

To highlight words in an open voice or round video note transcript, supply `transcriptionWords` alongside `transcription`. Each range uses seconds on the media timeline (`startTime`, `endTime`) and UTF-16 string offsets (`startOffset`, `endOffset`). Ends are exclusive. Order the ranges by time and text position, without overlaps. The example highlights "Hello" during the first 0.4 seconds.

```ts
const transcript = {
  transcription: 'Hello, world!',
  transcriptionWords: [{ startTime: 0, endTime: 0.4, startOffset: 0, endOffset: 5 }],
}
```

> **Composer height** - there are no height props. The composer starts one line tall and grows with its content. Constrain it through `textInputProps.style` (e.g. `{ maxHeight: 120 }`), which is applied after the measured height and wins.

## Actions & Action Sheet {#actionsactionsheet}

Use `attachments.extraAction` to add a button beside the built-in tabs, for example to create a poll. Pass `{ label, renderIcon: ({ color, size }) => <PollIcon color={color} size={size} />, onPress: openPoll }`. The sheet closes before `onPress` runs. The action needs at least one available tab and does not send a message itself. You can also pass `extraAction` directly to `AttachmentMenu`.

To reuse the built-in sheet within your own overlay, mount `<AttachmentMenu {...menuProps} inline />` in a host view that covers the chat and forward `attachments.renderAttachmentMenu`'s props to it. The inline sheet fills that host and handles Android Back while open.

- **`attachments`** _(Bool | Object)_ - The built-in attachment menu behind the composer's paperclip, on by default; the paperclip shows when at least one tab's peer is installed. Tabs: `gallery` (an in-sheet grid with `expo-media-library`, the system picker with `expo-image-picker` otherwise), `camera` (`expo-image-picker`; a tab of its own only without the grid, which has a camera tile), `file` (`expo-document-picker`) and `location` (`expo-location`). Picks are sent through `onSend`: one `image` / `video` message per photo or video with the caption on the first, a `file` message per document, a `location` message. `false` hides the paperclip. An object configures it: `{ isEnabled?, tabs?, pickers?, isGalleryGridEnabled?, galleryQuality?, renderBackground?, extraAction?, onPick?, renderAttachmentMenu? }` - `tabs` picks and orders them; `pickers` (`{ gallery?, camera?, file? }`, each an `async () => PickedAttachment[]` that returns `[]` on cancel) replaces the Expo pickers with your own, for an app that picks with other libraries, and shows that tab without its Expo peer; `pickers.location` (`async () => CurrentLocation`: `{ status: 'located', latitude, longitude, accuracy? }`, `{ status: 'denied' }` or `{ status: 'failed' }`) finds the position in place of `expo-location`, and is called when the Location tab opens and on a retry, not on the tap that sends; `isGalleryGridEnabled: false` leaves Gallery to the system picker instead of the in-sheet grid, for an app without Android's `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`; `galleryQuality` (0 to 1, default 0.8) is the system photo picker's compression; `renderBackground()` draws the sheet's surface (a blur, say) in place of its color; `onPick(attachments, { caption })` intercepts the picks (`PickedAttachment[]`) and returns the messages to send, `null` to send nothing, or nothing for the default; `renderAttachmentMenu({ visible, onClose, tabs, onSend })` draws your own menu. Colors live in `theme.attachments`. `actions`, `onPressActionButton` and `renderActions` take precedence. See [Emoji keyboard and attachment menu](./whats-new.md#emojikeyboardandattachmentmenu) for the permissions each peer needs.
- **`actions`** _(Array)_ - Action options for the composer "+" button. Array of `{ title, action }`; add `icon` (and optional `color`) to an action to render an attachment **grid** (tiles) instead of a list. Opens the built-in themed `AttachmentSheet` - no extra dependency.
- **`onPressActionButton`** _(Function)_ - Callback when the "+" button is pressed (if set, the built-in `AttachmentSheet` is not shown)
- **`actionSheet`** _(Function)_ - Escape hatch for a custom system action sheet. **The bundled `@expo/react-native-action-sheet` dependency was removed**, so `context.actionSheet()` defaults to a no-op; pass your own implementation (with `ActionSheetProvider` in your tree) if you relied on it.
- **`actionSheetOptionTintColor`** _(String)_ - Tint color for action labels in the attachment sheet

</details>

<details>
<summary><strong>Messages, container &amp; bubbles</strong></summary>

## Messages & Message Container {#messagesmessagecontainer}

- **`messagesContainerStyle`** _(Object)_ - Custom style for the messages container
- **`renderMessage`** _(Component | Function)_ - Custom message container
- **`renderLoading`** _(Component | Function)_ - Render a loading view while the chat measures its layout on mount
- **`isLoading`** _(Boolean)_ - The history is loading. Over an empty list the chat shows a spinner in a service-colored circle (a 28 arc in a 36 circle, growing in from 0.3 over 150ms) in place of the empty-chat card. Messages already passed stay visible, without the spinner
- **`mediaTransfer`** _(Object)_ - Handlers for the media transfer buttons. `{ onDownload?, onCancel? }`. A message with `transfer: { type, progress?, totalBytes? }` draws the progress ring with a cancel ✕ over its photo, video, file, voice or round note (with "1.2 MB / 4.5 MB" when `totalBytes` or the file size is known); tapping it calls `onCancel(message)`. A message with `isDownloadRequired` draws the download arrow; tapping it calls `onDownload(message)`. Without `onDownload`, a voice note or photo then fetches itself. Remote voice notes, photos and round notes that need no app handling show the same ring while they load, from the request's own progress. A video's button is a button only with its handler: without `onCancel` (or `onDownload`) the ring is drawn but the tap goes to the video. A custom video renderer can draw the same button with `VideoTransferOverlay` (`message`, optional `accessibilityLabel`, `size` of the ring, `style`, and `renderProgress(fraction)` to draw inside the ring during a transfer, in place of the cancel cross and the size pill) and call the handlers through `useMediaTransfer()` (`onDownload(message)`, `onCancel(message)`, `hasDownloadHandler()`, `hasCancelHandler()`)
- **`renderChatEmpty`** _(Function | null)_ - What to show while there are no messages. By default a greeting card: "No messages here yet...", a line of help and a big 👋 that sends itself when tapped, centered over the wallpaper. Return your own element to replace it, or pass `null` for nothing. The card is exported as `ChatEmpty`.
- **`emptyChatGreeting`** _(String | null)_ - The greeting on the empty-chat card, sent as a message when tapped; default `'👋'`. `null` keeps just the title.
- **`firstUnreadMessageId`** _(String | Number | null)_ - The first message the user has not read. A full-width "Unread Messages" bar is drawn above it and the chat opens scrolled so the bar is at the top. Keep it fixed while the chat is open (the bar stays until you leave), e.g. computed once from the unread count when the screen mounts.
- **`renderUnreadSeparator`** _(Function | null)_ - Custom "Unread Messages" bar, or `null` to only scroll to the first unread message. The default is exported as `UnreadSeparator`.
- **`renderChatFooter`** _(Component | Function)_ - Custom component to render below the MessagesContainer (separate from the ListView)
- **`listProps`** _(Object)_ - Extra props for the message list, an [`AnimatedLegendList`](https://legendapp.com/open-source/list/api/props/) (e.g. `drawDistance`, `maintainScrollAtEnd`, `onViewableItemsChanged`). The list renders oldest first, not inverted, so `onEndReached` fires at the newest message. Handlers the list uses itself (`onScrollBeginDrag` / `onScrollEndDrag`, `onMomentumScrollBegin` / `onMomentumScrollEnd`, `onContentSizeChange`, `onItemSizeChanged`, `onMetricsChange`, `onLayout`, the viewability callbacks) run after its own, and `contentContainerStyle` goes on top of its padding.

## Message Bubbles & Content {#messagebubblescontent}

- **`renderBubble`** _(Component | Function(`props: BubbleProps`))_ - Custom message bubble. Receives [BubbleProps](https://github.com/kesha-antonov/react-native-chat/blob/main/src/Bubble/types.ts) as parameter.
  Returning the built-in `<Bubble {...props} />` with extra props keeps its layout: `formatTimeLabel(message, label)` returns the text of the time in place of the formatted `label` (also on `Time`), and `mediaOverlay={{ background? }}` draws a message without a caption as a media bubble, with the time and checks over it on `background` (a node, e.g. a blur) instead of the dark pill. Use it for media you draw with `renderCustomView`.
- **`renderMessageText`** _(Component | Function)_ - Custom message text
- **`renderMessageImage`** _(Component | Function)_ - Custom message image. The built-in one opens the photo viewer on tap: it pages through every photo in the chat, oldest first, with a "3 of 12" counter, the caption, sender and date; pinch or double-tap zooms, and a swipe up or down closes it
- **`onPressImage`** _(Function(`message`))_ - Called when a message's photo is tapped, instead of opening the built-in photo viewer; the bubble keeps its built-in look. Not called while the tap belongs to the photo's download or cancel button
- **`renderMediaViewerPage`** _(Function(`props: MediaViewerPageProps`))_ - Draws a page of the built-in photo viewer in place of the zoomable photo, in a box the size of the window; the viewer keeps its pager, counter, caption and drag to close. Receives `{ message, index, width, height, pageWidth, listRef, imageProps, onZoomStateChange }`: return `<MediaViewerPage {...props} />` for pages that stay as they are, and call `onZoomStateChange(index, true)` while your page zooms or scrolls on its own, so the viewer leaves the gestures to it. Memoize it
- **`renderMessageVideo`** _(Component | Function)_ - Custom message video. The built-in `MessageVideo` takes `autoPlay` _(Bool)_: `renderMessageVideo={props => <MessageVideo {...props} autoPlay={props.currentMessage._id === idToStart} />}` plays that video or round note, with sound, as soon as it is ready
  A video without a URI can show transfer controls in the default bubble. Set `video: ''` for a regular video or `videoNote: true` for a round note, with `isDownloadRequired` or an active `transfer`.
  For a regular video that opens in your own viewer, return `<MessageVideo {...props} poster={thumbnail} onOpen={openVideo} />`. It shows the poster and transfer controls without creating an inline player. `renderPosterControls({ message, isTransferring, playControl, transferControl })` draws what sits over the poster in place of the play button and the transfer ring: return `playControl` and `transferControl` where you want them, or your own.
  A round note on a player your app creates and owns renders with `<RoundVideoNote player={player} message={message} position={position} poster={thumbnail} />`. It borrows the expo-video player while mounted and never releases it: the app loads, swaps and disposes of it, and remounts the view (a new `key`) for a new player. It does not float over the list when scrolled away and does not loop silently. `onRequestPlay(stop)` is called before it starts with sound: return `false` to refuse, or a function the note calls when it stops; call `stop` to stop it from outside. `useIsMessageViewable(message._id, message.rowKey)` tells whether the row is on screen (`undefined` before the list reports), to create the player only for visible notes.
- **`renderMessageAudio`** _(Component | Function)_ - Custom message audio. The built-in `MessageAudio` takes `autoPlay` _(Bool)_ and `onPlaybackEnded` _(Function)_: `autoPlay` starts the voice note as soon as it is ready, and `onPlaybackEnded()` is called when a note plays to its end on its own (not for a pause, a seek or a stop). `autoPlay` starts a message once for the life of the chat, so a row that scrolls away and back does not play again; pass it for the one message that should start, since only one note plays at a time. It is ignored for a view-once note and while the file is uploading or downloading
  When your app plays voice notes itself, `VoiceMessageView` draws the built-in voice note around your player: `{ position, waveform, duration, currentTime, isPlaying, isUnread, isDisabled, onPress, onSeek(seconds), accessibilityLabel, control, timeAccessory, transcription }`, times in seconds. It creates no player and loads nothing. `control` replaces the play button, `timeAccessory` sits after the time, and `transcription` (`{ isOpen, isLoading?, onPress, accessibilityLabel?, renderContent(color) }`) adds the transcribe button and the text it opens
- **`renderMessageLocation`** _(Component | Function)_ - Custom renderer for `IMessage.location`; defaults to a map card that opens the system maps app on tap
- **`renderMessageFile`** _(Component | Function)_ - Custom renderer for `IMessage.file`; defaults to a document bubble (a circle with the extension, the name, the size) that opens the file in the share sheet (`expo-sharing`) or through `Linking` on tap. A file without a `uri` (not on the device yet) still shows its name and size; its tap does nothing unless the message has a `transfer` or `isDownloadRequired`. `MessageFile` takes `onPress(file)` to replace opening it and an `accessibilityHint`
- **`messageActions`** _(Array | Function(`message`, `defaults`))_ - Long-press context menu actions. Each item is `{ key?, label, icon?, onPress, destructive? }`. An array **replaces** the built-in actions; a function receives the message and the built-in actions for it and returns what to show, so you can extend, filter or reorder them. See [Message actions](./guides.md#messageactionslongpresscontextmenu).
- **`defaultMessageActions`** _(Bool | `MessageActionKey[]`)_ - The built-in actions, in this order: `reply`, `copy`, `forward`, `pin`, `edit`, `select`, `delete`. Default `true` (all that can work); an array picks and orders them; `false` turns them off. Each shows only when it can work: Reply when `reply.isEnabled` is not `false`; Copy for messages with text when `expo-clipboard` or `@react-native-clipboard/clipboard` is installed; Edit on your own text messages when `onEditMessage` is set; Forward / Pin / Delete when their callbacks are set; Select when a selection can be acted on (a clipboard, Forward or Delete). They are also off when `onLongPressMessage` is set and `messageActions` is not, so an app that handles long-press itself keeps doing so.
- **`onEditMessage`** _(Function(`message`, `text`))_ - Turns on the "Edit" action for your own text messages. Edit puts the text in the composer under an "Editing" banner; sending then calls this instead of `onSend`. Return `false` to keep the editor open with the text as typed, when the edit could not be saved. Closing the banner cancels the edit.
- **`onDeleteMessage`** _(Function(`message`))_ - Turns on the "Delete" action (not red).
- **`onRetryMessage`** _(Function(`message`))_ - Turns on "Retry" for your own messages that failed to send (`isFailed`), first in their menu above Delete, whatever `defaultMessageActions` lists.
- **`highlightText`** _(String)_ / **`highlightTextStyle`** _(TextStyle)_ - Words to mark in every message's text, links included (case-insensitive), e.g. the query of a search in the chat; yellow behind black text by default.
- **`onForwardMessage`** _(Function(`message`))_ - Turns on the "Forward" action.
- **`onForwardMessages`** _(Function(`messages`))_ - Forwards the messages checked in selection mode, oldest first (also turns on "Forward"). Without it the selection bar's Forward calls `onForwardMessage` once per message.
- **`onDeleteMessages`** _(Function(`messages`))_ - Deletes the messages checked in selection mode, oldest first (also turns on "Delete"). Without it the selection bar's Delete calls `onDeleteMessage` once per message.
- **`onSelectionChange`** _(Function(`messages`))_ - Multi-select: "Select" in the long-press menu checks the message, a tap checks or unchecks others (check circles on the left, a tinted row), and a bar replaces the composer with the count, Copy (texts joined oldest first), Forward and Delete. Called on every change with the checked messages; with `[]` once it ends (the X, Android's back, or the last message unchecked).
- **`renderSelectionBar`** _(Function(`{ count, actions, onClose, messages }`) | null)_ - Custom bar in the composer's place while selecting, or `null` to keep the composer and drive the selection from your own header through `onSelectionChange`.
- **`fetchLinkPreview`** _(Function(`url`) => Promise<`LinkPreview` | null>)_ - A web page preview (accent bar, site name, bold title, description, picture full width or as a 48dp thumbnail) is drawn under the text for any message with `linkPreview` data. For messages without it, this fetches one for the first link in the text, e.g. from your server's Open Graph endpoint; each URL is fetched once per app run. `IMessage.linkPreview: null` turns it off for one message.
- **`renderLinkPreview`** _(Function(`{ preview, currentMessage, position, maxWidth, onPress }`) | null)_ - Custom link preview, or `null` to draw none. The default is exported as `LinkPreviewCard`.
- **`onPressLinkPreview`** _(Function(`preview`, `message`))_ - Called when a link preview is tapped, instead of opening its URL.
- **`onPinMessage`** _(Function(`message`))_ - Turns on the "Pin" action; it reads "Unpin" on a message with `isPinned: true`. Toggle `isPinned` in the handler.
- **`renderCustomView`** _(Component | Function)_ - Custom view inside the bubble
- **`isCustomViewBottom`** _(Bool)_ - Determine whether renderCustomView is displayed before or after the text, image and video views; default is `false`
- **`onPressMessage`** _(Function(`context`, `message`))_ - Callback when a message bubble is pressed
- **`onLongPressMessage`** _(Function(`context`, `message`))_ - Callback when a message bubble is long-pressed; you can use this to show action sheets (e.g., copy, delete, reply). Setting it (without `messageActions`) turns the built-in long-press menu off
- **`isMessageGestureEnabled`** _(Bool | Function(`message`))_ - Whether the bubble itself is part of the row's tap / long-press surface that `reactions` and `messageActions` rely on; default is `true`. Pass `false`, or a predicate, for messages that render natively interactive content - the row beside the bubble stays pressable either way. See [Interactive content inside bubbles](./guides.md#interactivecontentinsidebubblesvideoplayersmaps).
- **`imageProps`** _(Object)_ - Extra props to be passed to the [`<Image>`](https://reactnative.dev/docs/image) component created by the default `renderMessageImage`. `resizeMode` is `'cover'` unless set here
- **`imageStyle`** _(Object)_ - Custom style for message images
- **`videoProps`** _(Object)_ - Extra props to be passed to the video component created by the required `renderMessageVideo`
- **`messageTextProps`** _(Object)_ - Extra props to be passed to the MessageText component. Useful for customizing link parsing behavior, text styles, and matchers:
  - `matchers` - Custom matchers for linking message content (like URLs, phone numbers, hashtags, mentions)
  - `linkStyle` - Custom style for links
  - `linkProps` - Return press or accessibility props for a detected plain-text link, e.g. `linkProps: ({ url }) => ({ onLongPress: () => copy(url) })`. The callback receives `{ url, label, type, open }`. The label reflects `stripPrefix`. Call `open()` to run the usual press action. A matcher with its own `renderLink` handles its own actions.
  - `email` / `phone` / `url` - Enable/disable parsing (default: true)
  - `hashtag` / `mention` - Enable/disable parsing (default: false)
  - `hashtagUrl` / `mentionUrl` - Base URLs (e.g. `'https://x.com/hashtag'`)
  - `stripPrefix` - Strip 'http://' or 'https://' from URL display (default: false)

A custom matcher, replacing the default phone linking with an action sheet:

```tsx
<Chat
  messageTextProps={{
    phone: false, // Disable default phone number linking
    matchers: [
      {
        type: 'phone',
        pattern: /\+?[1-9][0-9\-\(\) ]{7,}[0-9]/g,
        getLinkUrl: (text: string) => text.replace(/[\-\(\) ]/g, ''),
        style: styles.linkStyle,
        onPress: (url: string) => {
          const options: {
            title: string
            action?: () => void
          }[] = [
            { title: 'Copy', action: () => setStringAsync(url) },
            { title: 'Call', action: () => Linking.openURL(`tel:${url}`) },
            { title: 'Send SMS', action: () => Linking.openURL(`sms:${url}`) },
            { title: 'Cancel' },
          ]

          showActionSheetWithOptions({
            options: options.map(o => o.title),
            cancelButtonIndex: options.length - 1,
          }, (buttonIndex?: number) => {
            if (buttonIndex === undefined)
              return

            const option = options[buttonIndex]
            option.action?.()
          })
        },
      },
    ],
    linkStyle: { left: { color: 'blue' }, right: { color: 'lightblue' } },
  }}
/>
```

See the full example in [LinksExample](https://github.com/kesha-antonov/react-native-chat/blob/main/example/components/chat-examples/LinksExample.tsx).

</details>

<details>
<summary><strong>Avatars, username, date &amp; time, system messages</strong></summary>

## Avatars {#avatars}

Avatars and sender names show in group chats only: a one-to-one chat has neither.

- **`isGroupChat`** _(Bool)_ - Whether this is a group chat; default is auto-detected (more than one other sender in `messages` means a group)
- **`isAvatarVisible`** _(Bool)_ - Show avatars beside incoming messages; default `true` in group chats, `false` in one-to-one chats, and `true` whenever `renderAvatar` is a function. Pass `true` to keep avatars in one-to-one chats
- **`renderAvatar`** _(Component | Function)_ - Custom message avatar; set to `null` to not render any avatar for the message
- **`isUserAvatarVisible`** _(Bool)_ - Whether to render an avatar for the current user; default is `false`, only show avatars for other users
- **`isAvatarVisibleForEveryMessage`** _(Bool)_ - When false, avatars will only be displayed when a consecutive message is from the same user on the same day; default is `false`
- **`onPressAvatar`** _(Function(`user`))_ - Callback when a message avatar is tapped
- **`onLongPressAvatar`** _(Function(`user`))_ - Callback when a message avatar is long-pressed
- **`isAvatarOnTop`** _(Bool)_ - Render the message avatar at the top of consecutive messages, rather than the bottom; default is `false`

## Username {#username}

- **`isUsernameVisible`** _(Bool)_ - Show the sender's name on the first message of each run of incoming messages; default `true` in group chats and `false` in one-to-one chats (see `isGroupChat`)
- **`renderUsername`** _(Component | Function)_ - Custom Username container

## Date & Time {#datetime}

- **`timeFormat`** _(String)_ - Format to use for rendering times; default is `'LT'` (see [Day.js Format](https://day.js.org/docs/en/display/format))
- **`dateFormat`** _(String)_ - Format to use for rendering dates; default is `'D MMMM'` (see [Day.js Format](https://day.js.org/docs/en/display/format))
- **`dateFormatCalendar`** _(Object)_ - Format to use for rendering relative times; default is `{ sameDay: '[Today]' }` (see [Day.js Calendar](https://day.js.org/docs/en/plugin/calendar))
- **`renderDay`** _(Component | Function)_ - Custom day above a message. This is also how the day label is styled - it receives `DayProps` (`createdAt`, `dateFormat`, `dateFormatCalendar`, `containerStyle`, `wrapperStyle`, `textProps`, `isAnimated`), so render the built-in `Day` with the styles you want:

  ```tsx
  import { Chat, Day, DayProps } from '@kesha-antonov/react-native-chat'

  <Chat
    renderDay={(props: DayProps) => (
      <Day {...props} wrapperStyle={{ backgroundColor: '#eee' }} textProps={{ style: { color: '#333' } }} />
    )}
  />
  ```

  `isAnimated` is `true` for the floating header that sticks to the top while scrolling and `false` for the inline separators, so one function can style them differently.
- **`renderTime`** _(Component | Function)_ - Custom time inside a message
- **`timeTextStyle`** _(Object)_ - Custom text style for time inside messages (supports left/right styles)
- **`isDayAnimationEnabled`** _(Bool)_ - Enable animated day label that appears on scroll; default is `true`

## System Messages {#systemmessages}

- **`renderSystemMessage`** _(Component | Function)_ - Custom system message

</details>

<details>
<summary><strong>Load earlier, typing indicator, quick replies, scroll to bottom</strong></summary>

## Load Earlier Messages {#loadearliermessages}

- **`loadEarlierMessagesProps`** _(Object)_ - Props to pass to the LoadEarlierMessages component. The button is only visible when `isAvailable` is `true`:
  - `isAvailable` - Controls button visibility (default: false)
  - `onPress` - Callback when button is pressed
  - `isLoading` - Shows a loading cell, a spinner in a 36 service circle, in place of the button (default: false)
  - `isInfiniteScrollEnabled` - Enable infinite scroll up when reaching the top of messages container, automatically calls `onPress` (not yet supported for web). The list then ends in the loading cell instead of a button while `isAvailable`
  - `label` - Override the default "Load earlier messages" text
  - `containerStyle` / `wrapperStyle` / `textStyle` - Custom styles for the button
  - `activityIndicatorStyle` - Custom style for the loading indicator
  - `activityIndicatorColor` - Color of the spinner's arc (default: the date pill's text color)
  - `activityIndicatorSize` - Deprecated and ignored: the spinner is a fixed 28 arc
- **`renderLoadEarlier`** _(Component | Function)_ - Custom "Load earlier messages" button

## Typing Indicator {#typingindicator}

- **`isTyping`** _(Bool)_ - Typing Indicator state; default `false`. If you use `renderFooter` it will override this.
- **`renderTypingIndicator`** _(Component | Function)_ - Custom typing indicator component
- **`typingIndicatorStyle`** _(StyleProp<ViewStyle>)_ - Custom style for the TypingIndicator component.
- **`renderFooter`** _(Component | Function)_ - Custom footer component on the ListView, e.g. `'User is typing...'`; see [CustomizedRenderingExample.tsx](https://github.com/kesha-antonov/react-native-chat/blob/main/example/components/chat-examples/CustomizedRenderingExample.tsx) for an example. Overrides default typing indicator that triggers when `isTyping` is true; the indicator comes as the second argument, `renderFooter(props, typingIndicator)`, to keep it next to your own footer.
- **`TypingStatus`** _(Component)_ - The messenger way to show it: in your chat header, three dots that swell in turn before "typing" (waves for a recording, arrows for an upload). `<TypingStatus users={typingUsers} action='recordingVoice' isGroup color={accent} />` reads "typing", "Anna is typing", "Anna and Max are typing", "recording a voice message"... `ChatList` rows use it for `typingUsers` / `typingAction`, and `getTypingText` gives the text alone

## Quick Replies {#quickreplies}

See the [quick replies example in messages.ts](https://github.com/kesha-antonov/react-native-chat/blob/main/example/example-expo/data/messages.ts).

- **`onQuickReply`** _(Function)_ - Callback when sending a quick reply (to backend server)
- **`renderQuickReplies`** _(Function)_ - Custom all quick reply view
- **`quickReplyStyle`** _(StyleProp<ViewStyle>)_ - Custom quick reply view style
- **`quickReplyTextStyle`** _(StyleProp<TextStyle>)_ - Custom text style for quick reply buttons
- **`quickReplyContainerStyle`** _(StyleProp<ViewStyle>)_ - Custom container style for quick replies
- **`renderQuickReplySend`** _(Function)_ - Custom quick reply **send** view

## Scroll to Bottom {#scrolltobottom}

The button comes up after you scroll back towards the newest message by `scrollToBottomOffset`, or when a message arrives while you are away from the newest one, and goes away at the newest message (or after scrolling away again by the same distance, when scrolling brought it up). Messages that arrive while you are away are counted in a badge, which counts down as each one scrolls into view.

- **`isScrollToBottomEnabled`** _(Bool)_ - Show the scroll-to-bottom button; default `true`. Passing `true` explicitly also keeps the older behaviour of a non-inverted list scrolling to its end on layout
- **`isScrollToBottomBadgeEnabled`** _(Bool)_ - Count new messages in a badge on the button; default `true`
- **`scrollToBottomComponent`** _(Function)_ - Custom Scroll To Bottom Component container
- **`renderScrollToBottomUnreadCount(count)`** _(Function)_ - Replaces the unread badge with `{ content, accessibilityLabel? }`. The button keeps its icon and scroll action. Return `content: null` to hide the badge, or omit the renderer to keep the built-in counter. Without an `accessibilityLabel` a screen reader reads the `scrollToBottom` label
- **`scrollToBottomOffset`** _(Integer)_ - How far to scroll before the button shows or hides; default `100`
- **`scrollToBottomStyle`** _(Object)_ - Custom style for Scroll To Bottom wrapper (position, bottom, right, etc.)
- **`scrollToBottomContentStyle`** _(Object)_ - Custom style for Scroll To Bottom content (size, background, shadow, etc.)

</details>
