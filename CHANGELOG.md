# Changelog

## [7.8.1] - 2027-01-02

No changes to the library code. This release updates the README shown on npm.

### Documentation
- The migration command works on macOS, and the guide describes what behaves differently
- AI replies are streamed with `expo/fetch` and an explicit end event
- The README shows how to become a sponsor
- The total downloads badge shows live numbers
- `npm fund` links to the sponsors page

## [7.8.0] - 2026-12-26

### ✨ Features
- `theme.fontFamily` sets the typeface of the whole chat, and `typography.<entry>.fontFamily` of one text ([#79](https://github.com/kesha-antonov/react-native-chat/pull/79))
- `isAttachButtonAlwaysVisible` keeps the attachment button while there is text ([#81](https://github.com/kesha-antonov/react-native-chat/pull/81))
- `messageTextProps.linkProps` adds a long press or accessibility actions to detected links ([#89](https://github.com/kesha-antonov/react-native-chat/pull/89))
- `count` on a reaction shows the full total when only some `userIds` are known ([#90](https://github.com/kesha-antonov/react-native-chat/pull/90))
- Screen readers hear photos in the chat's language, and on the web who wrote a message and its status; `ChatLabels` has eight new labels ([#80](https://github.com/kesha-antonov/react-native-chat/pull/80))

### 🐛 Fixes
- Messages no longer tremble by a pixel on Android screens of some densities ([#91](https://github.com/kesha-antonov/react-native-chat/issues/91))
- No more `Invalid style property of "direction"` errors on the web ([#83](https://github.com/kesha-antonov/react-native-chat/issues/83))
- Web: a finger scrolls the messages ([#78](https://github.com/kesha-antonov/react-native-chat/pull/78)), rows are drawn while the list scrolls ([#76](https://github.com/kesha-antonov/react-native-chat/pull/76)), and stay in place when an earlier page loads ([#77](https://github.com/kesha-antonov/react-native-chat/pull/77))
- Dates and prices are no longer linked as phone numbers ([#82](https://github.com/kesha-antonov/react-native-chat/pull/82))
- A chat sliding in from the window's edge no longer gets too much safe area padding ([#84](https://github.com/kesha-antonov/react-native-chat/pull/84))
- Letting go of the record button early no longer brings up the microphone prompt ([#85](https://github.com/kesha-antonov/react-native-chat/pull/85))
- The camera and location are asked for only while not allowed yet, so the chat keeps its focus on Android ([#86](https://github.com/kesha-antonov/react-native-chat/pull/86))
- The record button is announced in the chat's language ([#88](https://github.com/kesha-antonov/react-native-chat/pull/88))
- `messagesContainerRef` takes a `useRef<AnimatedList>(null)` without a cast ([#87](https://github.com/kesha-antonov/react-native-chat/pull/87))

## [7.7.2] - 2026-12-24

### 📦 Dependencies
- Security updates for the development tools, the example app and the docs site; the library itself is the same as 7.7.1

## [7.7.1] - 2026-12-24

### 📝 Docs
- The README shows the animated feature tour and screenshots again

## [7.7.0] - 2026-12-24

### ✨ Features
- The chat runs on `react-native-gesture-handler` 2.30 and newer as well as on 3, so Expo SDK 55 to 57 keep the version they install ([#75](https://github.com/kesha-antonov/react-native-chat/issues/75))

### 🐛 Fixes
- Messages no longer lie over each other when a chat opens with `react-native-reanimated` older than 4.7 (Expo SDK 57 and older)
- The keyboard no longer covers the text field on Android with React Native older than 0.86 (Expo SDK 55 and 56)
- A pinch to zoom no longer ends and drops a round video note on Android

## [7.6.0] - 2026-12-24

### ✨ Features
- `EmojiGrid` takes `isOpen`: a grid kept mounted in a closed panel starts over on the next open

### 🐛 Fixes
- An installed `react-native-gesture-handler` older than 3 is named in the log instead of only crashing with "usePanGesture is not a function" ([#75](https://github.com/kesha-antonov/react-native-chat/issues/75))
- `useStreamingMessages`: starting a new stream keeps the previous one's last tokens, and tokens after `stop()` no longer land in the next reply
- Links cover whole phone numbers and multi-part hosts, and leave out the punctuation that ends the sentence
- Built-in markdown: bold italic, brackets and titles in link targets, a spaced `*` as plain text, and `highlightText`
- Matchers of the same `type` each keep their own handlers
- Custom renderers (`renderSend`, `renderComposer`, `renderInputToolbar`, `renderChatFooter`, `renderLoading` and others) may use hooks
- A draft passed in `text` is no longer cleared as the chat opens, and `onDraftChange` reports clearing it
- Voice notes and attachments sent while editing a message are posted instead of dropped
- A voice note is no longer lost when text appears in the composer while it is recorded or sent, or when a tap switches to video right after it
- The emoji keyboard opens on the grid with fresh recents, respects `textInputProps.maxLength`, and closes on web and with a hardware keyboard
- The attachment gallery shows new photos and changed photo access each time it opens
- With `isMultiline={false}` the field keeps focus on web after Enter sends
- The unread badge drops deleted messages, and `firstUnreadMessageId` matches ids of either type
- A tap on a quote whose message is not loaded no longer shows a way back
- Day pills name the date of a message dated ahead and stop saying "Today" at midnight
- The floating date no longer fades out during a drag that starts right after the last one
- A frozen system message without a `user` no longer throws, and a user with id `0` has no avatar on their own messages
- `ChatList` drops the selection when the archive opens or closes, asks before deleting on web, and orders day and month as the language does
- Avatar initials keep an emoji whole and skip extra spaces in the name
- A paused voice take is kept when resuming it fails or its trimmed file cannot be written
- A voice note that failed to load recovers when its message gets a new `audio` uri
- An inline video started from its own controls stops the playing note, and pauses for a note or a recording
- The now playing bar closes when a voice note ends in the `expo-audio` player
- A round note that cannot be loaded no longer gets stuck playing, and one paused by a call or another app shows as paused
- A tap on a round note that failed to load loads it again and plays it
- The photo viewer counts pages correctly in right-to-left apps and on web, and stays on its photo when the screen rotates
- A message shows when the app adds it to its own array and passes a copy of that array
- A chat no longer opens with the scroll-to-bottom button showing at the newest message, or short of that message when a header is laid out late
- A chat under a navigation header that is laid out late no longer keeps the unread separator behind the header, nor on iOS its first messages
- With the keyboard open, the scroll-to-bottom button no longer hides a keyboard's height short of the newest message, and a tapped quote shows the way back
- The scroll-to-bottom button no longer comes up when the keyboard opens or closes over older messages, or when the chat is pulled past its top
- The scroll-to-bottom button no longer stays at the newest message after a tap on a quote whose message is in sight there
- The scroll-to-bottom button no longer flashes while the list follows new messages, and screen readers call it "Go to bottom" (`labels.scrollToBottom`)
- "Go to bottom", a tapped quote, `scrollToMessage` and the list ref's scroll methods show messages all the way instead of an empty list
- The list follows a growing streamed reply without stops, and goes all the way to a message sent from older ones
- A message the app adds a moment after `onSend` no longer makes the list start its scroll again
- Messages sent or received in quick succession no longer make the list step back between them
- A short chat keeps its messages in place when a bar above it, the reply bar or the composer changes height, and when it opens under a navigation header
- A short chat goes up and down together with the composer, instead of trailing it, jumping or staying behind it
- Messages stay with the composer while the keyboard, the emoji keyboard and its search take turns, and come back to where they were
- The composer and the messages glide down instead of dropping when a tap on the chat, the attachment button or Cancel in the emoji search sends the keyboard away
- Android: messages move in step with the composer as the keyboard opens and closes, instead of trailing it
- Android: the keyboard no longer closes and comes back as a voice take starts
- iOS: the composer and the messages glide with the keyboard also while uploads or a streamed reply keep updating the chat, instead of jumping there at once
- With the keyboard open, the empty chat's card and the loading spinner stay above the composer, and a tap on the card closes the keyboard
- `renderChatEmpty` fills the list of a chat with `isAlignedTop` instead of collapsing
- The "Load earlier" button shows again instead of an empty strip, stays put in a short chat as the keyboard opens, and no longer moves the messages when it takes turns with its spinner or leaves with the last page
- The floating date changes on time, and a row scrolled to the top is not left behind it, while something is open above the chat or over the composer
- In a chat that fits the screen the date stays with its messages when the list is pulled, instead of showing twice
- Holding the record button records while the list is still moving or the app is busy, instead of switching between voice and video
- The composer keeps its height, the messages their place and the keyboard stays open while a voice or video take is recorded
- The circle over a held record button grows and follows the voice again, and lands on the sent message when the list is moving
- A video take counts from zero, and its progress ring keeps to the circle at any size
- A video take that reaches its time limit goes straight to its preview, and a paused one keeps its frame while it is sent or deleted
- A message sent while the app is busy keeps its last letters and goes out once
- A key pressed right after sending no longer brings the sent text back
- An attachment keeps the caption typed, and the photo picked, just before the press on send
- Quick replies with checkboxes keep two choices made in quick succession
- A phone number needs at least five digits to become a link: "room 305" and "in 2026" are plain text
- Android 15 and newer: the composer's placeholder is no longer cut off in an Arabic app, nor too high in a Hindi one
- Right-to-left: the coordinates of a location message are no longer shown in reverse order
- In an app that is right-to-left itself (`I18nManager.isRTL`) the chat is laid out right-to-left whatever its `locale`: with an Arabic or Hebrew one bubbles, composer and panels were half mirrored back
- Spelling of the German, French and Spanish translations
- Web: the message list scrolls again and opens at the newest message
- Web: the field is one line high and grows with the text, and the send button stays in place and keeps working after a long text
- Web: the emoji keyboard lifts the messages instead of covering them
- Web: the photo viewer opens over the whole page instead of crashing, and Escape closes it
- Web: a round note's video fills its circle
- Web: a page rendered on a server takes the dark theme once it opens in the browser
- Web: a sent or received message scrolls into view when the chat is at its newest message, instead of staying below the last row
- Web: a chat opens with its messages in place, instead of sliding in over each other

### ⚡ Performance
- Web: a chat opens sooner: only the messages on screen are drawn first, the ones around them right after
- Sending, a status tick and a streamed token look only at the messages that changed: 2 to 4 times faster at 2000 messages, up to 10 times at 10000
- An update that rebuilds every message object is about a quarter faster at 10000 messages
- iOS: a chat opens about a frame sooner on Legend List 3.9.2 and newer, which had made it a frame later
- Voice notes with both `waveform` and `duration` are decoded on first play, not when they appear

### 📦 Dependencies
- `@legendapp/list` `^3.10.0` (was `^3.7.1`)

### 📝 Docs
- How to install gesture-handler 3 on Expo SDK 57 and older, and a corrected custom matcher example
- `@lodev09/react-native-true-sheet` needs `@radix-ui/react-dialog` and `@radix-ui/react-presence` on web

### 📲 Example app
- The web build bundles and renders again
- The web chat pages open without a hydration error

## [7.5.2] - 2026-12-22

### 🐛 Fixes
- Android: the composer's emoji keyboard scrolls ([#70](https://github.com/kesha-antonov/react-native-chat/issues/70))
- A quote no longer says "You" when someone else replies to their own message ([#68](https://github.com/kesha-antonov/react-native-chat/pull/68))

### 📝 Docs
- The props reference says which order `messages` go in, and the links to a removed Expo Snack are gone ([#71](https://github.com/kesha-antonov/react-native-chat/issues/71))

## [7.5.1] - 2026-12-16

### Fixes
- Screen reader labels follow the chat's language: the send button, the reactions expand button, the recording, playback and video recorder buttons, the loading spinner and the backdrops of the menus and sheets were always read in English. Each has a key in `labels`, translated in all 15 built-in languages

### 📝 Docs
- The README (and so the npm page) is short: pitch, features, install, one example and links to every page of the docs site, which now holds the full props reference and the guides

## [7.5.0] - 2026-12-14

### ✨ Features
- `onRecordingTakeChange(inProgress)` reports when a voice or round take starts and ends; `audioRecording.onAudioSessionChange(held)` when a voice take holds and hands back the audio session ([#59](https://github.com/kesha-antonov/react-native-chat/pull/59))
- `ChatListCell` takes `renderPreview` and `renderUnreadCount`; `ChatListItem.avatarId` picks the avatar color; `ChatList` takes `onSelectionModeChange` ([#60](https://github.com/kesha-antonov/react-native-chat/pull/60))
- `attachments.renderBackground` draws the attachment sheet's surface and `attachments.galleryQuality` sets the system photo picker's quality, also on `AttachmentMenu` ([#61](https://github.com/kesha-antonov/react-native-chat/pull/61))
- `Bubble` takes `formatTimeLabel` (also on `Time`) and `mediaOverlay={{ background }}` for media drawn by `renderCustomView` ([#62](https://github.com/kesha-antonov/react-native-chat/pull/62))
- `MessageVideo` takes `renderPosterControls`; `VideoTransferOverlay` takes `size`, `style` and `renderProgress` ([#63](https://github.com/kesha-antonov/react-native-chat/pull/63))
- `VoiceMessageView`: the built-in voice note layout around a player the app owns ([#64](https://github.com/kesha-antonov/react-native-chat/pull/64))
- `RoundVideoNote` plays a round note on an expo-video player the app owns, with `onRequestPlay`; `useIsMessageViewable` is exported ([#65](https://github.com/kesha-antonov/react-native-chat/pull/65))

### 🐛 Fixes
- Loading an earlier page of the same day no longer shifts the rows on screen by the height of the date separator ([#66](https://github.com/kesha-antonov/react-native-chat/issues/66), [#67](https://github.com/kesha-antonov/react-native-chat/pull/67))
- A group chat's preview leaves out the sender prefix when the sender has no name ([#58](https://github.com/kesha-antonov/react-native-chat/pull/58))

## [7.4.0] - 2026-12-06

### ✨ Features
- `IMessage.rowKey` keeps an optimistic message's row mounted when the server replaces its `_id` ([#50](https://github.com/kesha-antonov/react-native-chat/pull/50))
- `transcriptionWords` on a voice or round note highlights the spoken word in its open transcript during playback ([#53](https://github.com/kesha-antonov/react-native-chat/pull/53))
- `MessageVideo` takes `poster` and `onOpen(message)`: a regular video opens in the app's own viewer from its poster, without an inline player ([#54](https://github.com/kesha-antonov/react-native-chat/pull/54))
- `<AttachmentMenu inline />` draws the built-in attachment sheet inside the app's own overlay instead of a native modal, and closes on Android Back ([#55](https://github.com/kesha-antonov/react-native-chat/pull/55))
- `renderScrollToBottomUnreadCount(count)` replaces the unread badge on the scroll-to-bottom button and can label the button for screen readers ([#56](https://github.com/kesha-antonov/react-native-chat/pull/56))

### 🐛 Fixes
- Editing a message no longer writes into a controlled `text` draft; the draft comes back once the edit is saved or cancelled ([#48](https://github.com/kesha-antonov/react-native-chat/pull/48))
- The chat's own viewability config and an app's `viewabilityConfigCallbackPairs` get separate ids, so each tracks visible rows on its own ([#49](https://github.com/kesha-antonov/react-native-chat/pull/49))
- A sent voice note keeps its exact length in `duration` instead of whole seconds ([#51](https://github.com/kesha-antonov/react-native-chat/pull/51))
- A video or round note without a URI shows its download or upload controls: set `video: ''` or `videoNote: true` with `transfer` or `isDownloadRequired` ([#52](https://github.com/kesha-antonov/react-native-chat/pull/52))

## [7.3.0] - 2026-12-03

### ✨ Features
- `audioRecording.onDiscardRecording` and `videoRecording.onDiscardRecording`: called with the file of a take that will not be sent, in place of the built-in deletion
- `audioRecording.canReleaseAudioSession`: return `false` to keep the audio session in recording mode after a voice take, e.g. during a call
- `MessageAudio` and `MessageVideo` take `autoPlay`: the voice note, round note or video starts as soon as it is ready, once per message for the life of the chat ([#40](https://github.com/kesha-antonov/react-native-chat/pull/40))
- `MessageAudio` takes `onPlaybackEnded`, called when a voice note plays to its end on its own
- `VoiceWaveform` is exported: the voice note bars on their own, with `progress` and a tap-to-seek `onSeek`, for a custom audio bubble or player
- `onPressImage`: a tapped photo calls it with the message instead of opening the built-in viewer, on `Chat` and on `MessageImage` ([#41](https://github.com/kesha-antonov/react-native-chat/pull/41))
- `renderMediaViewerPage` on `Chat` (`renderPage` on `MediaViewer`) draws a page of the photo viewer; `MediaViewer` and `MediaViewerPage` are exported for a viewer over your own photos ([#41](https://github.com/kesha-antonov/react-native-chat/pull/41))
- `imageProps.resizeMode` is applied to message photos; the default stays `'cover'` ([#41](https://github.com/kesha-antonov/react-native-chat/pull/41))
- `attachments.pickers.location`: find the position yourself, without `expo-location`; resolves to the new `CurrentLocation` type ([#42](https://github.com/kesha-antonov/react-native-chat/pull/42))
- A file message without a `uri` (not on the device yet) is drawn with its name and size; `IMessageFile.uri` is now optional, so code reading `file.uri` has to allow for `undefined`
- `audioRecording.canUseAudioSession` and `videoRecording.canUseCapture`: return `false` to refuse a take and drop the one in progress, e.g. during a call
- `audioRecording.isPreviewAtLimitEnabled` stops a voice take at `maxDurationMs` into the paused preview; `videoRecording.isPreviewBeforeSendEnabled` shows every round take's preview before it is sent
- `audioRecording.recordingFileName`, `videoRecording.targetResolution` and `videoRecording.targetBitRate`: name the recorded file, set the round note's size and bit rate
- A sent voice take carries its `waveform` (the metered levels, up to 100) in `onSend`, so the bubble draws it without decoding the file
- `VideoTransferOverlay` and `useMediaTransfer` are exported for custom video renderers; `MessageFile` takes an `accessibilityHint`

### 🐛 Fixes
- The messages above the input stay in place when the chat's height changes while the keyboard opens or closes, such as a header above the chat that collapses with the keyboard, and when a reply bar or a taller input resizes the list: no jump, and nothing left behind the input afterwards ([#37](https://github.com/kesha-antonov/react-native-chat/issues/37))
- An edit that cannot be saved keeps the editor open: return `false` from `onEditMessage` and the text stays as typed. An edit emptied of its text is no longer sent, as an edit or as a new message ([#39](https://github.com/kesha-antonov/react-native-chat/pull/39))
- A voice or round video take cancelled while it was still starting or while its file was being written is no longer sent, and neither is one whose chat was closed meanwhile ([#38](https://github.com/kesha-antonov/react-native-chat/pull/38))
- A file reported by the camera for an earlier, cancelled round take no longer goes out as the next one
- Files of takes that are not sent (cancelled, too short, clips already joined) are deleted when `expo-file-system` is installed, instead of staying in the cache
- A voice take paused by the system (a phone call, the app going to the background) is kept as a paused take to send or resume; a recorder failure drops it and calls `onError`
- On Android, holding the mic records again: the first hold, with its permission prompt, and the first moments of every take no longer end it at once
- A round video take still recording when the app goes to the background is cancelled
- Voice takes no longer share one recorder, and the audio session goes back to playback only after the last take in the app has ended
- A voice note whose row scrolls away while it plays no longer starts the next note as if it had played to its end
- A new `duration` on a voice message no longer downloads and decodes its file again
- A voice note resumes after the system suspended audio (a call, another app) instead of staying silent
- `mediaPlayback.onMediaRead` is called once per note until the app clears `isMediaUnread`, not again each time the note is replayed
- A round note whose file is replaced while it plays stops instead of floating on with the old file
- The expo-audio fallback player waits for its rewind before it replays a finished note
- The photo viewer keeps the sizes of the 96 photos viewed last instead of every photo ever opened, and lets its pager scroll again when a zoomed photo is replaced ([#41](https://github.com/kesha-antonov/react-native-chat/pull/41))
- A position found after the attachment menu was closed is no longer shown on the next open: every open looks it up again
- The Location tab says when the position could not be found (`attachLocationUnavailable`, in all 15 languages) and a tap tries again; a last known position older than 30 seconds is no longer offered as the current one
- A video's upload or download ring no longer swallows taps when the app has no `mediaTransfer.onCancel` / `onDownload` for it, and screen readers hear "cancel upload" or "cancel download"

### 📲 Example app
- "Collapsing Header" demo: a title above the chat that collapses while the keyboard is open

## [7.2.0] - 2026-11-20

No changes to the library code. This release updates the README shown on npm.

### Documentation

- The Stream sponsor block and its logo are removed from the README

## [7.1.0] - 2026-11-18

### 🐛 Fixes
- The messages above the input stay above it while the keyboard opens and closes, scrolled up or at the newest message, with no jump or settle afterwards: the composer rides up with the keyboard and the list lifts its own content in step (`KeyboardChatScrollView`), instead of the whole chat being padded once the keyboard has moved ([#36](https://github.com/kesha-antonov/react-native-chat/issues/36))
- The scroll-to-bottom button no longer comes up or goes away when the keyboard opens or closes, and the list's scroll bar no longer shows while the keyboard moves
- Switching between the keyboard and the emoji panel no longer moves the input or the messages: the panel takes the keyboard's place instead of resizing the chat
- On Android, opening the attachment menu with the keyboard up no longer makes the messages jump behind it: the keyboard closes first, then the menu opens
- A `renderAccessory` component that uses hooks no longer throws when the input re-renders without new props

### 🔧 Deprecations
- `keyboardAvoidingViewProps`: Chat no longer uses a `KeyboardAvoidingView`. Only `keyboardVerticalOffset` is still read, as where the chat starts on screen

### 📦 Dependencies
- `react-native-keyboard-controller` peer range is now `>=1.21.7`, the first version with `KeyboardChatScrollView`

## [7.0.4] - 2026-11-18

No changes to the library code. This release updates the README shown on npm.

### 📝 Docs
- The author line links to the hire page at its new address, without a trailing slash
- The note about the author's app is gone from the README

## [7.0.3] - 2026-11-18

No changes to the library code. This release updates the README shown on npm.

### 📝 Docs
- README documentation links go straight to kesha-antonov.com
- The package homepage on npm is the documentation site
- The author line links to the author's site, and the app block is gone from the README

## [7.0.2] - 2026-11-17

### 🐛 Fixes
- A message nested thousands of levels deep no longer overflows the stack when the list compares it with its previous version

### 📦 Dependencies
- `lodash.isequal`, deprecated and unmaintained, is no longer a dependency; the list compares messages itself. Its types package, listed under `dependencies` by mistake, is gone too

### 📲 Example app
- A chat profile's Links tab lists and opens a shared link only when its scheme is safe, as the library does
- A deep link to a chat or profile id like `constructor` or `__proto__` no longer reaches into JavaScript's built-in objects, and Android backups of the app's data are off

## [7.0.1] - 2026-11-17

### 🐛 Fixes
- Links from messages open only with a safe scheme: `http`, `https`, `mailto`, `tel` or `sms` for text, markdown and link previews, plus `file` and `content` for media and files. A `javascript:`, `intent:`, `data:` or custom-scheme link does nothing; `isSafeLinkUrl` / `isSafeMediaUrl` are exported for your own handlers
- Markdown links work with `react-native-streamdown` without an `onPress` of your own
- A message with a field of the wrong type, no `_id` or a repeated `_id` no longer crashes `Chat`; the field or message is dropped. The same for chats in `ChatList`
- A row that throws while rendering hides itself instead of taking the chat down
- A very long message no longer freezes the chat while its links are found, nor does one made of thousands of links
- The warning for a message without `_id` or `user` no longer prints the message's text
- Right-to-left override characters are removed from a file's displayed name, so it cannot disguise its extension

### 📝 Docs
- A Security section in the README and on the docs site

## [7.0.0] - 2026-11-17

### 💥 Breaking
- The default look is the new `plain` appearance: a neutral background, white incoming and solid blue outgoing bubbles, no wallpaper, gradient or tails. `appearance='wallpaper'` brings back the previous look, and `defaultLightTheme` / `defaultDarkTheme` are now the `plain` pair

### ✨ Features
- `appearance` on `Chat`, `ChatList` and `ChatHeader` picks a built-in look, each a complete light and dark theme: `'plain'`, `'wallpaper'`, `'mono'` or `'soft'`, or a `{ light, dark }` pair of your own; `theme` / `darkTheme` merge on top. `chatAppearances` holds them all
- `colors.onAccent` colors the icons and text on an accent fill: the send and record button, badges, checks
- `reactions.renderReactionIcon` draws reactions as icons instead of emoji text, in the pills, the reactions bar and the pick's flight, so reactions can be keys of your own drawn with an icon set; it gets the key, the place, the size and color there and whether it is your own reaction (`null` keeps the text). `ReactionIcon` is exported for custom reaction displays

### 🐛 Fixes
- A link whose color matches its text (white on the night gradient bubble) is underlined, so it can be told apart
- The play glyph and the file icon in an incoming bubble take whichever of white and the bubble's color reads better on their button (on the night wallpaper theme's light blue, the dark one), and a reply box on any light accent line gets the stronger tint
- A reaction picked in the long-press bar flies to its own pill instead of always to the first one, and gives way to the pill once it lands. A custom `renderReactionPicker` gets the spot as `reactionTarget` and passes it to `ContextMenu`
- The long-pressed message no longer blinks out for a frame or two on Android as the overlay closes
- The first reaction (or any other change to a row) after a chat opened no longer remounts every row on screen, which blinked the messages and reloaded their images
- The lifted message follows its row while the list slides rows aside for a new reaction, so it lands back where the message is
- The send / record button is as tall as the composer's field at one line, 44 instead of 36, as in Telegram; `theme.sendButton.size` and `theme.radii.sendButton` still set it

### 📲 Example app
- An Appearance picker in the Explore tab sets the look of every demo and the Chats tab
- A Theme picker in the Explore tab switches the whole app between System (the default), Light and Dark
- A Reaction Icons demo: reactions as keys drawn with Lucide icons, filled for your own

## [6.1.5] - 2026-11-07

### 📝 Docs
- The README shows the dark feature showcase by default (npm included) and the light one in a light theme

## [6.1.4] - 2026-11-07

### 📝 Docs
- The README's opening GIF loads from the release tag as well, like the feature showcase

## [6.1.3] - 2026-11-07

### 📝 Docs
- The README's showcase GIFs load from the release tag, so the npm page shows the current ones instead of a cached copy

## [6.1.2] - 2026-11-06

### 📝 Docs
- The feature showcase opens in the dark theme and switches to light, with a wider typing indicator

## [6.1.1] - 2026-11-06

### 📝 Docs
- The README's Features section (and so the npm page) and the website's intro play an animated showcase of the chat's features, in light and dark

## [6.1.0] - 2026-11-06

### ✨ Features
- `ChatHeader`: the chat screen's bar to match `ChatList` (back arrow, avatar, name, "online" / "typing" status line, buttons); its status colors are `theme.chatList.headerSubtitle` / `headerSubtitleActive`
- `chatRef` with `scrollToMessage(id, { animated, viewPosition, isHighlighted })`, to move to a message from outside the chat
- `highlightText` / `highlightTextStyle` mark words in every message's text, e.g. a search query
- `onRetryMessage` adds "Retry" to your own failed messages
- `theme.textScale` multiplies every text size, for an app's own text-size setting
- `bottomInset` for a host that knows the composer's bottom inset better than the measurement
- `attachments.pickers` (`gallery`, `camera`, `file`) use the app's own pickers instead of the Expo ones, and `attachments.isGalleryGridEnabled: false` leaves Gallery to the system picker (no `READ_MEDIA_IMAGES` needed)
- `ChatList`: `timeFormat` / `dateFormat` for the rows' time and date, `headerRightPosition: 'afterSearch'`
- A custom `renderFooter` gets the typing indicator as its second argument

### 🐛 Fixes
- `ChatList`: a failed last message shows the red error badge instead of a check that read as sent
- Android: the send and attach buttons' press ripple is round instead of a square around the circle
- With voice and video notes off, the send button stays in its slot (disabled while empty) instead of leaving a blank space
- `ChatList`: swiping or dragging a row no longer copies the whole chat to the UI thread, which failed on a `Date` in `lastMessage.createdAt`
- `listProps` handlers the list uses itself (drag, momentum, content size, item size, metrics) run after its own instead of being dropped, and `contentContainerStyle` adds to its padding
- The chat measures its place in the window again as the keyboard opens, so a chat in a panel that slides in with a transform keeps the composer on the keyboard
- Android: the composer's text no longer drops a little on the first typed letter
- `Chat` is memoized: a parent re-render with the same props no longer renders the conversation again

## [6.0.1] - 2026-11-03

### 📝 Docs
- The README (and so the npm page) opens with a showcase of the example app's Chats demo

## [6.0.0] - 2026-11-02

A new default look and built-in messenger features: emoji keyboard, attachment menu, link previews, multi-select, media transfer states, and reworked voice and round video notes.

### 💥 Breaking
- FlashList support removed (`isFlashListEnabled`, the `@shopify/flash-list` peer): it stopped drawing after fast flings on Android
- The message list is [Legend List](https://legendapp.com/open-source/list/) instead of `FlatList` (far fewer dropped frames). `listProps` takes Legend List props, `messagesContainerRef` is a `LegendListRef`, and the list renders oldest first (indexes count from the oldest; `onEndReached` fires at the newest)
- New default look (gradient outgoing bubbles, wallpaper, tails, inline time, in-bubble reactions, name colors, floating composer); restore any of it through `theme` / `darkTheme`
- Requires `react-native-gesture-handler` 3, React Native 0.82+ and React 19; components rendered outside `Chat` need a `GestureHandlerRootView`
- Round video notes require `react-native-vision-camera` 5 (with nitro modules / image) and expo-video's `createVideoPlayer`; add the camera and microphone permission keys
- The native attachment sheet requires `@lodev09/react-native-true-sheet` 3+
- On by default (with an opt-out): voice and round notes once their peers are installed (`audioRecording` / `videoRecording={false}`), emoji button and paperclip (`emojiKeyboard` / `attachments={false}`), long-press menu (`defaultMessageActions={false}`), swipe-to-reply (`reply.swipe.isEnabled: false`), scroll-to-bottom button (`isScrollToBottomEnabled={false}`), reactions expand button (`reactions.renderExpandedPicker={null}`), big emoji (`theme.bubble.bigEmojiMaxCount: 0`), empty-chat greeting (`renderChatEmpty`)
- The send / record button sits outside the composer's capsule; a custom `renderSend` goes there too
- The long-press menu opens beside the finger after 0.4s; Delete is no longer red; actions run after it closes
- `reply.swipe.renderAction` gets `progress` as distance over 50pt
- `scrollToBottomOffset` defaults to `100`
- Avatars and sender names show in group chats only (`isAvatarVisible`, `isGroupChat`)
- `isInfiniteScrollEnabled` shows a loading cell; `activityIndicatorSize` is ignored
- `reactions.isEnabled` defaults to on when `onReactionPress` is passed; tapping a reply quote jumps to it unless `reply.onPress` is set
- Voice notes: round notes don't autoplay (`mediaPlayback.isRoundVideoAutoplayEnabled`), the unread dot reads `isMediaUnread`, takes of 700ms or less are dropped, `theme.voice` thresholds changed, speed control moved to the "now playing" bar
- `textInputRef` is typed `RefObject<ComponentRef<typeof TextInput> | null>`

### ✨ Features
- Round video notes pause and resume into the same video; the paused circle holds its last frame (Android)
- Swipe between all of a chat's photos in the viewer, with counter, caption, sender and date; pinch / double-tap to zoom (`mediaViewerCounter`, `mediaViewerDate` labels)
- Slide along the emoji category strip
- Reaction pills show who reacted (`reactions.getUser`); up to three reactions per person (`Chat.toggleReaction`, `{ maxPerUser }`)
- A round note keeps playing in the long-press menu
- `TypingStatus` for headers and list rows (`TypingAction`, `getTypingText`)
- Drafts (`onDraftChange`), kept aside while editing
- `ChatList` and `useChatList`: search, selection, archive, swipe to archive, pinned chats, unread, typing, drafts
- Built-in emoji keyboard (`emojiKeyboard`, `EmojiGrid`) and attachment menu (`attachments`, `AttachmentMenu`)
- File messages (`IMessage.file`, `MessageFile`) and link previews (`IMessage.linkPreview`, `fetchLinkPreview`, `LinkPreviewCard`)
- Media transfer states: progress, cancel, download (`IMessage.transfer`, `isDownloadRequired`, `mediaTransfer`)
- `isLoading` spinner over an empty chat
- Multi-select (`onSelectionChange`, `onForwardMessages`, `onDeleteMessages`, `renderSelectionBar`)
- "Unread Messages" bar (`firstUnreadMessageId`, `UnreadSeparator`)
- Default message actions Reply, Copy, Forward, Pin, Edit, Select, Delete (`defaultMessageActions`); a `messageActions` function receives them
- Edit mode, "edited" mark, failed status badge
- Voice and round notes: lock, pause, resume, trim, send animations, waveform bubbles, floating round note, "now playing" bar, auto-play next, playback speed, view once, transcription, raise to listen, server waveforms
- `useChatMessages`, `reply.isEnabled`, `reply.onReply`, `isGroupChat`, `isAvatarVisible`, `getChatCapabilities()`
- Wallpaper (`theme.wallpaper`, `renderWallpaper`) and screen-fixed outgoing gradient
- New theme tokens, icons, exports and labels in all 15 locales

### ⚡ Performance
- `lib/` is compiled with the React Compiler, so every app gets its memoization
- Rows render only what changed: a send, status tick, reaction or streamed token re-renders one row
- A keystroke, reply, edit or recording tick re-renders only the composer (or just the timer), not `Chat` or the rows
- Selection, highlights, link previews and the unread bar wake only the rows they concern
- Chats open faster: menus, recorders, the attachment menu and swipe arrows mount on first use; messages paint a frame after the composer
- Cheaper rows and gradient: cached day labels and times, shared themed styles, one colour-scheme subscription
- Voice and round-note progress runs on the UI thread

### 🐛 Fixes
- Round video notes play on a finger tap on Android
- Round video notes record on Android again (a zoom or torch error no longer ends the take)
- A round note's time pill is no longer cut under the circle
- No Reanimated "Reading from `value` during component render" warning with the React Compiler
- A photo grouped under its sender's previous message no longer pokes past the bubble's corner
- `ChatList`: failed avatars fall back to initials, failed thumbnails are dropped, Android rows no longer clip text
- Emoji categories answer a tap mid-scroll
- Gradient bubbles are no longer one colour on iOS
- A chat opens with its rows in place on Android
- A custom `renderChatEmpty` is no longer upside down
- Streamed markdown replies show text as it arrives
- Switching light / dark no longer scrolls the chat
- The long-press menu follows its message and no longer covers it
- A long-press on media no longer also opens it on release
- RTL for the context menu and reaction picker
- Many smaller animation, layout and Android fixes

### 📦 Dependencies
- New optional peers: `@react-native-async-storage/async-storage`, `expo-media-library`, `expo-document-picker`, `expo-location`, `expo-sharing`, `expo-image`, `expo-clipboard`, `@react-native-clipboard/clipboard`
- Toolchain: React Native 0.88.1, React 19.3.1, gesture-handler 3.4.0, Reanimated 4.7.1, worklets 0.13.1, Jest 30, ESLint 10

### 📲 Example app
- New Chats tab: a small messenger on `ChatList` with profiles, archive, typing and an AI bot
- Demo messages go through sending, sent and read
- Native tabs; Expo SDK 58; runs on Android
- Demo photos from Unsplash
- Examples slimmed to defaults plus what each shows

### 📝 Docs
- New README screenshots; README covers the new features, peers and permissions
- Troubleshooting: iOS 26 blur, "Cannot read property 'Chat' of undefined", bare React Native setup
- README, streaming guide and migration guide cover the photo viewer, round-note pause, app-owned status, Stop button, `forceRTL`, theme tokens and building blocks

## [5.0.1] - 2026-09-15

### ⚡ Performance
- Message rows no longer allocate a day wrapper or per-commit objects on every render
- The full-screen image viewer mounts only once it is opened, instead of with every message that carries an image
- The link parser and the touchable's style list are memoised
- Bubble press-scale and gestures moved onto the overlay path only, so they are not rebuilt for bubbles that never use them

### 📦 Other
- **Documentation site:** [kesha-antonov.github.io/react-native-chat](https://kesha-antonov.github.io/react-native-chat/), generated from this README so the two cannot drift apart
- **Releases publish from CI through npm trusted publishing.** The tarball now carries provenance - a signed, verifiable link back to the workflow run that built it - and there is no npm token stored in the repository to leak or rotate

## [5.0.0] - 2026-09-03

### 💥 Breaking
- **`disableKeyboardProvider` → `enableKeyboardProvider`, `disableGestureHandlerRootView` → `enableGestureHandlerRootView`.** Both were opt-out flags with inverted (double-negative) naming - `disableX = false` to get the default. Renamed to positive, opt-in flags (default `true`, matching the previous default behavior); pass `false` to get the old opt-out effect. `enableGestureHandlerRootView` only shipped in 4.4.0, two days ago, so this is a straight rename rather than a deprecated alias.

### 🐛 Fixes
- **Chat list rows clipped their text on Android**: the name and the preview line had a fixed height but no line height, and Roboto with its font padding is taller, so descenders and emoji were cut and the typing / recording icon sat above the text's middle. Both lines now set a 20pt line height
- Pinned `collapsable={false}` on the view wrapping the message list and composer. Its only paint prop (`opacity`) is conditional on the chat's ready state, so on every mount that view's Fabric shadow-node flattening eligibility flipped once, right after becoming ready - restructuring the Yoga tree directly above the composer on the same cycle a remounted `Chat` first accepts a keystroke. That matches the timing of the Fabric/Yoga layout assertion still being reported against [#17](https://github.com/kesha-antonov/react-native-chat/issues/17) even with `enableGestureHandlerRootView={false}` set; upstream (facebook/react-native#48203, #52349) remains unresolved, so this narrows one concrete trigger rather than closing out the underlying RN bug.
- **Stopped flooding the dev console with Reanimated warnings.** 16 call sites passed a dependency array to `useAnimatedStyle` / `useDerivedValue` / `useAnimatedReaction`, and Reanimated 4 logs `[Reanimated] dependencies should only be used in web implementation.` once per call per render when one is passed on native. The array on `Item`'s per-row day lookup meant one warning per message row per render, so simply browsing the example app produced over 3000 of them, burying anything else in the log. No behavior change: with the Babel plugin (which every React Native and Expo setup has) the hooks derive their inputs from the worklet's closure on both native and web, so the arrays were only ever read by a plugin-less web build

### 📲 Example app
- **Replaced three dead sample-asset hosts.** `download.blender.org`'s `BigBuckBunny_320x180.mp4` and `file-examples.com`'s sample MP3 now both 404, and `placeimg.com` no longer resolves at all - so Media & Voice rendered black boxes instead of video, the audio bubble in Basic / Reply / Slack / Reactions had nothing to decode, and every avatar plus the sample image in Customized Rendering came up blank. They now point at `test-videos.co.uk` (Big Buck Bunny, 10s), the SoundHelix MP3 the Media example already used, and `picsum.photos`. Same swap in `expoSnack/ExpoSnack.tsx`
- **Slack Style no longer prints a day pill above every message.** Its custom `renderMessage` rendered its own `<Day>` with no same-day guard, while the list already renders a day separator on each day change around whatever `renderMessage` returns - so "Today" repeated between every message and the real separator showed twice. A custom `renderMessage` should not render its own day header
- **Links & Patterns no longer turns dates into phone links.** The screen's deliberately loose phone pattern also matches ISO dates like `2025-12-25`, and the "disabled" branch of its `renderLink` only dropped the underline - the text stayed pressable and was still announced as a link to screen readers. Candidates that libphonenumber-js rejects now render as ordinary text

### 🔧 Deprecations
- **`minComposerHeight`, `maxComposerHeight`, `minInputToolbarHeight` are still here.** 4.4.0 said they would go in `5.0.0`; they stay one more major so this release is a rename-only break, and are now slated for `6.0.0`. Nothing has ever read them, so setting them still does nothing - use `textInputProps.style` to constrain the composer ([#14](https://github.com/kesha-antonov/react-native-chat/issues/14))

### 📝 Docs
- `AGENTS.md` still described the built-in translations as `en, es, fr, de, ru`; there have been 15 since 4.4.0

## [4.4.0] - 2026-08-20

### ✨ Features
- **Right-to-left (RTL) layout support.** `Chat` now auto-detects right-to-left languages (Arabic, Hebrew, Persian, Urdu, and a few others) from the `locale` prop and mirrors the chat accordingly: message bubble side, avatar side and spacing, bubble corner radii, the input toolbar's control order, and the voice-message slide-to-cancel gesture direction. Override the auto-detection with the new `forceRTL` prop. Every consumer-facing `LeftRightStyle` override (bubble colors, per-message style overrides) still resolves by message ownership ("my messages" vs. "theirs"), not by which physical side a message happens to render on. New `useIsRTL()` hook, plus `isRTLLocale` / `mirrorPosition` exports.
- **11 more built-in languages.** Chinese, Arabic, Portuguese, Japanese, Korean, Italian, Turkish, Hindi, Dutch, Polish, and Indonesian join the existing English/Spanish/French/German/Russian translations, bringing built-in `locale` coverage to 15 languages. (Each now lives in its own file under `src/locales/`, with a single source of truth that a locale missing its bundled `dayjs` locale data fails to typecheck against, instead of only failing a runtime test.)

### 🐛 Fixes
- **Chat list rows clipped their text on Android**: the name and the preview line had a fixed height but no line height, and Roboto with its font padding is taller, so descenders and emoji were cut and the typing / recording icon sat above the text's middle. Both lines now set a 20pt line height
- **New `disableGestureHandlerRootView` prop** to skip the `GestureHandlerRootView` Chat mounts around itself, for apps that already mount one (directly, or via something like a bottom sheet library). A nested one can't be auto-detected the way `KeyboardProvider` is - `react-native-gesture-handler` doesn't expose that publicly - so this is an explicit opt-out. Reported alongside a rare Fabric/Yoga layout assertion on iOS that gets more likely with a nested root view ([#17](https://github.com/kesha-antonov/react-native-chat/issues/17)).
- Locked in the "reuse the app's `KeyboardProvider`?" decision on mount instead of re-reading it every render, so `Chat` can no longer be re-parented between a `KeyboardProvider` and a bare fragment mid-lifetime - a structural change React can only handle by unmounting and remounting the whole subtree ([#17](https://github.com/kesha-antonov/react-native-chat/issues/17)).
- The input toolbar no longer briefly renders at offset 0 when the chat mounts with the keyboard already up and isn't full-screen (e.g. below a navigation header). It now stays hidden until the real on-screen position has been measured, instead of revealing as soon as the layout event that kicked off that measurement fires ([#12](https://github.com/kesha-antonov/react-native-chat/issues/12)).
- **`theme.spacing.inputToolbarPaddingV`** themes the input bar's vertical padding, and `theme.spacing.screenEdge` now accepts independent `left`/`right` values (a single number still works, for backward compatibility) ([#18](https://github.com/kesha-antonov/react-native-chat/issues/18)).
- **Day/Time month and day names now actually localize.** They previously fell back to English silently whenever the *host app's* `dayjs` instance had registered the locale rather than this library's own - easy to hit in any workspace/monorepo where more than one physical copy of `dayjs` ends up installed. This library's own `dayjs` instance now always carries the locale data for every language it ships translations for.

### 🔧 Deprecations
- **`minComposerHeight`, `maxComposerHeight`, `minInputToolbarHeight`** are now marked `@deprecated`. None of the three has ever been read anywhere - they're vestigial from `react-native-gifted-chat` - so setting them has always silently done nothing. Use `textInputProps.style` to constrain the composer instead. They'll be removed in `5.0.0` ([#14](https://github.com/kesha-antonov/react-native-chat/issues/14)).

## [4.3.0] - 2026-08-06

### ✨ Features
- **Modern messenger-style redesign** of the default look: azure accent (replacing the old Messenger blue), softer 18px bubbles with grouped corners, inline 12px time with vector delivery ticks, rounded composer with an accent send-button, translucent day-separator pill, sender name at the top of a group, and a softened scroll-to-bottom button.
- **Theme system + dark mode**: new `ChatTheme` with `colors` / `radii` / `spacing` / `typography` / `avatar` / `sendButton` tokens, plus `defaultLightTheme` / `defaultDarkTheme`. Override any subset via the `theme` and `darkTheme` props on `<Chat>`; the resolved theme is shared through context and switches at runtime with the color scheme. Explicit per-component style props still win.
  - New `useTheme()` hook and `useThemedStyles(factory)` helper for building theme-aware `StyleSheet`s (both exported).
- **Tighter message grouping**: consecutive messages from the same author get softened inner corners and reduced spacing, so a run of messages reads as one group.
- **Video & audio messages now have real default renderers** instead of "not implemented" placeholders:
  - Inline playback when the optional `expo-video` / `expo-audio` peers are installed; otherwise a tappable `MediaCard` that opens the media in the system player.
  - `MessageVideo` / `MessageAudio` now receive `currentMessage` (previously rendered with no props).
  - Inline video uses the current `expo-video` `fullscreenOptions` API (no deprecation warning) and shows a dark placeholder while the first frame loads instead of flashing a white box.
- **Voice notes** (optional): hold-to-record mic with slide-to-cancel and a live recording bar (uses `expo-audio`). Playback renders a decoded **waveform** with a progress cursor when `react-native-audio-api` is installed. Enable with `audioRecording={{ isEnabled: true }}`.
- **Video notes** (optional): a round front-camera recorder via `react-native-vision-camera`, falling back to `expo-image-picker`'s system camera. Enable with `videoRecording={{ isEnabled: true }}`.
- **Location messages**: `IMessage.location` now renders a default map card that opens the system maps app on tap, with a `renderMessageLocation` override and `MessageLocation` component.
- **Markdown message text**: render AI/streamed replies as markdown. Opt in with `messageTextProps={{ markdown: true }}` (streamed messages auto-render as markdown unless disabled). Ships a **built-in dependency-free renderer** (headings, bullet/ordered lists, blockquotes, fenced + inline code, bold/italic/strikethrough, and links) that handles streaming-incomplete markdown gracefully, so it works out of the box. When the optional `react-native-streamdown` peer is installed it is used instead for richer streaming-safe rendering; `markdownProps` is forwarded to it. Exposed as `BasicMarkdown`.
- **Animated delivery status**: the "pending" clock now spins while sending; `sent` / `received` render as crisp vector check marks (replacing the `✓` / `🕓` glyphs).
- **Icon override registry**: an `icons` prop on `<Chat>` lets you replace any built-in icon (send, mic, camera, play, pause, check, checkAll, clock, pin, plus, close, chevronLeft, chevronDown, emoji, paperclip, reply, pencil, lock, trash) with your own - e.g. `lucide-react-native`. The built-in icons are the official [Lucide](https://lucide.dev) glyphs, rendered via the optional `react-native-svg` peer; if it isn't installed they fall back to dependency-free drawn icons. Exposed `ChatIcons` type, `useIcons`, and an `Icon` resolver component.
- **Long-press context menu**: a new `messageActions` prop (array or per-message function of `{ label, icon?, onPress, destructive? }`) shows a floating, themed action menu anchored to the bubble on long-press, with an optional reactions row on top when reactions are enabled. Exposed the `ContextMenu` component and `MessageMenuItem` type.
- **Themed attachment sheet**: the composer "+" actions now open a dependency-free, themed slide-up sheet (`AttachmentSheet`) instead of the system action sheet. Add `icon`/`color` to an action to render an attachment **grid** (tiles + grab handle) instead of a list.
- **Composer redesign (field-as-bar)**: the composer is now one rounded field spanning the bar, with inset attachment (paperclip) and camera buttons on the right and an optional emoji button on the left (`onPressEmoji`). The text field grows to a max height then scrolls internally on native (previously unbounded), its `lineHeight` matches sent bubbles, and the bar pads for the home indicator (safe-area). New theme tokens: `composer` (minHeight/maxHeight/fieldPaddingH/insetIconSize), `voice` (cancel/lock thresholds), `colors.inputFieldBorder`, and `radii.inputField` is 18.
- **Send button is always visible**: it shows accent (active) when there's text to send and a muted gray (inactive) when the field is empty, so the right slot is never empty - except when a voice/video/stop control takes its place (e.g. with `audioRecording` enabled, the empty field shows the mic and switches to send once you type). The default send glyph is now the Lucide "send" paper-plane, rendered via `react-native-svg` when available (with a dependency-free triangle fallback) instead of a vertical arrow.
- **Reply/edit banner**: the reply preview is now a flush banner inside the bar (shared background + hairline) with a leading reply glyph, and supports an `edit` mode (pencil glyph) via `mode`.
- New overridable icons: `emoji`, `paperclip`, `reply`, `pencil`, `lock`, `trash` (drawn fallbacks; override via the `icons` prop).
- **Localization (i18n)** for UI strings: a `labels` prop on `<Chat>` overrides any string, and built-in translations ship for `en`/`es`/`fr`/`de`/`ru` (selected by the existing `locale` prop). All previously hardcoded strings (composer placeholder, send, cancel, load earlier, today, voice/video/location labels, slide-to-cancel, reply/edit banner, camera permission) now route through it. Exposed the `ChatLabels` type, `defaultLabels`, `translations`, `resolveLabels`, and the `useLabels` hook.
- **Voice note playback, fully interactive**: drag-to-scrub and tap-to-seek on the waveform, a playback-speed pill (1x / 1.5x / 2x), a disabled control while the file decodes, and a bar count derived from the measured width instead of a fixed 40 (which overflowed its row). `IMessage.duration` labels a note before its file has decoded.
- **Only one thing plays at a time**: a shared playback registry stops whatever else is playing when a voice note or round video note starts. Previously every bubble owned an independent player.
- **Round video notes redesigned**: sized from the screen rather than a fixed puck, with a circular progress ring, a duration + unwatched dot rendered under the circle on the chat background, a mute badge while silent, and a stop target while playing.
- **Video note recorder redesigned**: the conversation dims behind the recorder instead of being replaced by near-black, the preview fills most of the screen width, the progress arc is a thin white stroke with no track, camera flip and torch share a pill, a pause control appears mid-take, and the recording bar carries a red dot, an `m:ss,t` timer with tenths and a centred CANCEL beside a large send button.
- **Hold-to-record video notes**: the shutter now uses the same three-way gesture as a voice note - hold to record, slide up to lock, slide left to cancel - so the muscle memory carries between the two recorders.
- **One control for both recorders**: when voice and video are both enabled, a single tap swaps the right-slot control between mic and camera and a hold records. The inset camera button inside the field is dropped in that case so there is only one camera entry point.
- **Locked voice recording gets real controls**: a 44pt trash target and a live waveform driven by the microphone's metering, replacing the "Cancel" text link. The amplitude halo now tracks measured loudness instead of pulsing on a timer.
- **`isMultiline`** on `<Chat>`: `true` (default) keeps the return key inserting a newline; `false` turns it into Send, which is what a single-line composer should do. The composer previously had no submit handler at all, so the return key could never send.
- New `AudioRecordingProps` options - `maxDurationMs`, `onPermissionDenied`, `onTooShort` - and `VideoRecordingProps` gains `minDurationMs` and `onPermissionDenied`, so a denied permission or a discarded take is no longer silent.

### 🐛 Bug Fixes
Voice recorder:
- **A quick tap left a recording nothing could stop.** `start` awaits three native calls, so a release could land before the recorder was live; `finish` then bailed and `start` went hot with no gesture in progress. Measured on a simulator: a 40ms tap produced a timer at 0:26 and climbing, with the composer replaced by the recording bar and no control on screen that ended it. The release is now remembered and applied once the recorder is actually running.
- **A locked recording silently discarded the *next* take.** `onFinalize` returned early on the locked path, leaving the `cancelArmed` shared value latched, so the following motionless release read as "cancelled" and sent nothing with no explanation.
- **The recorder was never stopped on unmount**, leaving the microphone hot (and the iOS recording indicator lit) after navigating away, with the toolbar stuck showing a frozen bar.
- **The audio session was left in PlayAndRecord**, routing output to the receiver and muffling every voice note played after recording one.
- **A refused microphone permission returned silently**, leaving a permanently dead button on iOS, which never re-prompts.
- The lock pill's chevron pointed **down** while the lock gesture is up.

Video note recorder:
- **The shutter stayed live with no camera device**, so pressing it called `startRecording` on a null ref, threw, and dismissed the entire sheet with no message - what you get on any simulator.
- **Closing mid-recording never stopped the camera.** vision-camera kept recording into an orphaned file and its completion callback could post the note the user had just cancelled.
- The hint read **"Cancel" directly under a button that sends**.
- **Removed the POC path** that sent a hardcoded, Google-hosted sample MP4 as the user's own video note whenever the native module was not linked.

Playback:
- **The waveform never worked.** `ctx.decodeAudioDataSource(uri)` does not exist in `react-native-audio-api` 0.13; every voice note threw during decode, was swallowed by the catch, and silently degraded to a tappable card. Now calls `decodeAudioData`, falling back to the old name for older versions.
- **The play control was invisible on outgoing bubbles**: `colors.accent` and `colors.outgoingBubble` are the same azure in the default light theme, so the circle vanished into the bubble at 1:1 contrast. A shared, position-aware media palette now inverts the control on the sender's side.
- **A round note's timestamp and ticks rendered white on the light chat background**, because the note strips its bubble background while the meta row kept the outgoing palette.
- **Pausing a voice note rewound it to 0:00** - `source.stop()` also fires `ended`, so pause ran the completion handler.
- **Round notes autoplayed muted on a loop from mount**, so every note in a list played at once and none could ever be heard. They now hold their first frame and play with sound on tap.
- **Incoming round notes were pinned to the right edge** by a hardcoded `alignSelf`.

Chat and composer:
- **The input toolbar could sit behind the keyboard.** `useKeyboardVerticalOffset` read the nearest `SafeAreaProvider` frame, but react-native-safe-area-context seeds a nested provider from its parent - so with an app-level provider (the documented setup, and what expo-router does) the offset stayed 0 however far down the screen the chat started. It is now measured from the chat container itself with `measureInWindow`.
- **Every chat mount visibly jumped.** The same nested-provider seeding made the toolbar render once with the window's insets and again with the measured ones - bottom 34 -> 0 on an iPhone. Chat's provider is now seeded with zero insets, so the first frame matches what a chat inside a navigator settles on.
- **The composer never grew with its content** - not on a newline, and not on wrapping text either. It sized itself from `onContentSizeChange` into an explicit height with `scrollEnabled` false until already at maximum, and the two conditions deadlocked: the handler fired once at mount and never again. It now auto-sizes between `minHeight` and `maxHeight`.

### ⚠️ Breaking / Migration
- **Removed `@expo/react-native-action-sheet` as a dependency.** The library no longer bundles or wraps an action sheet. The `actionSheet` prop and `context.actionSheet()` remain as an escape hatch but default to a no-op - if you relied on the built-in action sheet (e.g. calling `context.actionSheet()` in a custom `onLongPressMessage`), either pass your own `actionSheet` implementation (install `@expo/react-native-action-sheet` yourself and wrap your tree in `ActionSheetProvider`) or adopt the new `messageActions` context menu. The composer "+" actions need no change - they now use the built-in themed `AttachmentSheet`.

### ⚡ Performance
- **Memoized message rows.** Each list row (`Item`) is now wrapped in `React.memo` with a conservative comparator: message data is deep-compared (any change to text, status, reactions, etc. re-renders) and every other prop is reference-compared (any new render-function, config, style, or shared-value reference re-renders). The only skip is a genuine no-op, so appending a message no longer re-renders every visible row - and there is no path where new props leave stale content on screen. For best results, memoize custom render props (`renderBubble`, etc.) on your side.
- Missing prev/next messages at the list edges now use a shared frozen empty object instead of a fresh `{}` each render, so the row memo's fast path holds.
- **Tuned FlatList virtualization** defaults for chat lists (`removeClippedSubviews` on Android, `initialNumToRender`, `maxToRenderPerBatch`, `windowSize`, `updateCellsBatchingPeriod`) - all overridable via `listProps`.

### 🔧 Improvements
- Reactions, day pill, typing indicator, reply preview/quote, "Load earlier" pill, attachment button, system messages, and the initials-avatar palette are all theme-driven, with proper dark-mode colors (previously hard-coded; some were broken in dark mode).
- Reply UI now uses the shared accent (fixing the stale `#0084ff` in the reply preview and message-reply quote).
- Styling is consistent and DRY: every component reads design tokens through `useThemedStyles`; inline style objects were replaced with `StyleSheet` factories.

### 🧹 Internal
- Removed dead duplicate `src/MessageReply.tsx` and `src/ReplyPreview.tsx` (the exported components live in `src/components/`).

### 📦 Dependencies
- Added optional `peerDependencies` (all gated by `peerDependenciesMeta.optional`, nothing is required): `expo-video`, `expo-audio`, `expo-image-picker`, `react-native-audio-api`, `react-native-vision-camera`, `react-native-streamdown`, `react-native-svg` (used for the Lucide send glyph; falls back to a drawn icon when absent).

### 📦 Dependencies (example app)
- The example app moves to **Expo SDK 57** (React Native 0.86.2, React 19.2.3, gesture-handler 2.32, reanimated 4.5.3, worklets 0.10.3), and the library's own toolchain now mirrors it rather than drifting behind. Adds `react-native-audio-api` so the waveform path is actually exercised.

### 🛠️ Tooling
- Migrated the library and the example app to **Yarn 4** (corepack-driven `packageManager`, `nodeLinker: node-modules`, Berry lockfiles). CI now enables corepack and uses `yarn install --immutable`.

### 📝 Docs
- New README sections covering the redesign: "What's new vs react-native-gifted-chat", one-line theming, voice/video/location messages, custom icons (e.g. Lucide), markdown rendering for AI replies, the long-press message-actions menu, and a performance overview.
- Added a migration guide from `react-native-gifted-chat`.

### 📲 Example app
- New demo screens (registered in the chat stack and the "Explore" list): **Context Menu**, **Media & Voice**, **Theming & Icons**, and **Localization (i18n)**.
- Added a lightweight `EmojiPicker` for the composer emoji-button demo, and updated the AI bot and Slack examples for the new theming/composer APIs.

## [4.2.0] - 2026-08-05

### ⚠️ Upgrade notes
Everything new in this release is opt-in, but four fixes change how an existing chat lays out. Read these before upgrading:

1. **Remove `useHeaderHeight()` if you pass it to `keyboardVerticalOffset`.** The default used to be `insets.top`, which could not see a navigation header, so the README recommended compensating with `useHeaderHeight()`. Chat now measures the offset itself - if you keep passing it, the toolbar floats above the keyboard by a header height. This is the only change that requires a code edit.
2. **The message row is full-width now** and the 70% width cap moved from the row onto the bubble. Custom `containerStyle` / `wrapperStyle` overrides that assumed the old row width may render differently; bubbles beside an avatar get slightly more room.
3. **Chat no longer passes `statusBarTranslucent` / `navigationBarTranslucent`** to the `KeyboardProvider` it mounts. If you relied on Chat forcing that, set it yourself through `keyboardProviderProps`.
4. **A `KeyboardProvider` mounted by your app is now detected and reused.** In that setup `keyboardProviderProps` no longer applies - configure the provider where you mount it. `disableKeyboardProvider` still opts out entirely.

### ✨ Features
- **Row-wide press target for reactions**: the long-press surface now spans the whole message row instead of just the bubble, so pressing the empty space beside a bubble opens the reaction picker. The message row is full-width now and the 70% width cap moved from the row onto the bubble itself (bubbles beside an avatar therefore get slightly more room).
- **`isMessageGestureEnabled`**: opt a message's *bubble* out of that surface (accepts a bool or a per-message predicate) for content that must own its touches - e.g. `isMessageGestureEnabled={message => !message.video}`. The surface moves behind the bubble rather than disappearing, so long-pressing beside the bubble still opens the picker and reactions are never lost for that message.
- **Optional FlashList engine** ([#3](https://github.com/kesha-antonov/react-native-chat/issues/3)): set `isFlashListEnabled` to render messages with `@shopify/flash-list` v2 instead of `FlatList`, which recycles rows and removes the `VirtualizedList: You have a large list that is slow to update` warning on long histories. `@shopify/flash-list` is an **optional** peer dependency - when it is missing the prop is ignored, a warning is logged, and `FlatList` is used. The chat wires FlashList's `maintainVisibleContentPosition` for you (`startRenderingFromBottom` on non-inverted lists, `autoscrollToBottomThreshold: 0.2`), and `listProps` still overrides everything. `isInverted`, the floating day header, infinite scroll and the scroll-to-bottom button all keep working.

- **Keyboard-aware top alignment** ([#2736](https://github.com/FaridSafi/react-native-gifted-chat/issues/2736)): `isAlignedTop` now takes `'auto'` as well as a boolean. In `'auto'` a conversation that fits on screen sits at the top while the keyboard is closed and re-anchors to the bottom while it is open, so a two-message chat starts under the header and moves above the keyboard when the composer is focused. Alignment moved from the wrapper onto the list's content container (`flexGrow` + `justifyContent`), which also fixes `isAlignedTop: true` for long chats: the list used to size itself to its content and get clipped by the chat container, leaving the messages unscrollable. Works with either `isInverted` setting. Only `'auto'` subscribes to keyboard events, so the other modes cost nothing. Ignored (with a warning) when `isFlashListEnabled` is set, since FlashList positions its own items.

### 🐛 Bug Fixes
- **Android navigation bar overlapping the app after leaving the chat** ([#2755](https://github.com/FaridSafi/react-native-gifted-chat/issues/2755)): the `KeyboardProvider` Chat mounts for you passed `statusBarTranslucent` / `navigationBarTranslucent`. On Android those tell the provider the app already draws behind the system bars, and it answers by zeroing the *activity content view's* margins - a window-level change it never undoes, so once a chat screen had been visited the whole app kept drawing under the navigation bar and a bottom tab bar ended up beneath the 3-button navigation. Chat no longer passes them: `react-native-keyboard-controller` turns both on by itself when the app is genuinely edge-to-edge (`react-native-edge-to-edge` installed, or RN's `isEdgeToEdge` constant), so forcing them could only ever mismatch a window that is not - and in an edge-to-edge app they additionally logged *"statusBarTranslucent and navigationBarTranslucent values are ignored"* on every mount. `keyboardProviderProps` still sets them explicitly if you need to.
- **Input toolbar hidden behind the keyboard** ([#11](https://github.com/kesha-antonov/react-native-chat/issues/11)): `keyboardVerticalOffset` means "how far down the screen the chat container starts", and it defaulted to `insets.top`. That value cannot see a navigation header - and because Chat mounts its own `SafeAreaProvider`, whose insets are clamped to the provider's on-screen position, a chat below a header got `0`. The toolbar therefore ended up roughly a header-height too low, i.e. behind the keyboard. Chat now takes the offset from its `SafeAreaProvider` **frame**, which safe-area-context measures natively against the root view (`offsetDescendantRectToMyCoords` on Android, `convertRect:toView:` on iOS) and refreshes on every layout change - so the toolbar sits on the keyboard whether the chat is full-screen or under a header, with no props to set. Passing your own `keyboardAvoidingViewProps.keyboardVerticalOffset` still overrides it. **If you currently pass `useHeaderHeight()` to work around this, remove it** - otherwise the toolbar will now float above the keyboard by that amount.
- **Nested `KeyboardProvider`** ([#11](https://github.com/kesha-antonov/react-native-chat/issues/11)): `Chat` mounted its own `KeyboardProvider` unconditionally, so an app that already mounts one at the root (the setup `react-native-keyboard-controller` documents) ended up with two. That is not harmless on Android: each provider installs an `OnApplyWindowInsetsListener` on the *activity's* root view and rewrites the content view's margins from its own `statusBarTranslucent` / `navigationBarTranslucent` props, so the nested provider relayouts the whole host app - and never restores the listener it replaced, leaving the app affected even after the chat screen is gone. Every keyboard event was also dispatched twice. `Chat` now detects a `KeyboardProvider` above it and reuses it; it still mounts one when the app has none, so no setup changes are needed. `disableKeyboardProvider` keeps working as an explicit opt-out.
- **Video controls no longer dead when reactions are enabled** ([#1](https://github.com/kesha-antonov/react-native-chat/issues/1)): the bubble's reaction gestures ran with the default `cancelsTouchesInView`, so on iOS they cancelled touches on native subviews and a `react-native-video` / `expo-video` player rendered through `renderMessageVideo` never got its play/seek/fullscreen taps. Both the tap and long-press recognizers now set `cancelsTouchesInView(false)`, and the tap gesture is only attached when `onPressMessage` is actually provided instead of always competing for touches.

### 📝 Documentation
- **`keyboardVerticalOffset`**: documented that it no longer needs to be set, and how to tell a too-small offset (toolbar behind the keyboard) from a too-large one (gap above it). Every example screen dropped the `useHeaderHeight()` workaround, and the `keyboardAvoidingViewProps` JSDoc - what you see in editor autocomplete - no longer tells you to set the offset for a header.
- Added an **App KeyboardProvider** example screen: a bare `<Chat>` under an app-level `KeyboardProvider`, the setup reported in [#11](https://github.com/kesha-antonov/react-native-chat/issues/11). The example app now mounts `KeyboardProvider` once at its root, as apps are expected to.
- Added a **Top Aligned (short chat)** example screen: a three-message chat with `isAlignedTop` switchable between `false` / `true` / `'auto'`, plus a toggle for the very tall bubbles from [#2617](https://github.com/FaridSafi/react-native-gifted-chat/issues/2617).
- **README corrected against the code.** The install commands said `react-native-chat`, which is a different package on npm - they now install `@kesha-antonov/react-native-chat`. Four documented props that the implementation never reads are gone: `dayProps` (style the day label through `renderDay`, which is now documented with a `DayProps` example) and `minComposerHeight` / `maxComposerHeight` / `minInputToolbarHeight` (the composer grows with its content; constrain it via `textInputProps.style`). `Chat.updateMessage` was announced in 4.1.0 but never shipped - it is not in the published 4.1.0 tarball - so it is no longer documented in the README or `docs/`; `useStreamingMessages` returns `setMessages` for the same purpose. `disableKeyboardProvider` is documented for the first time.

## [4.1.0] - 2026-06-19

### ✨ Features
- **Streaming (AI) messages**: token-by-token streamed replies for AI/chatbot UIs
  - `useStreamingMessages` hook — owns the message list and coalesces token pushes with `requestAnimationFrame` (one render per frame; only the streaming bubble re-renders), with `AbortController`-based stop
  - `IMessage.streaming` flag renders an inline blinking `StreamingCursor`
  - `Chat.updateMessage(messages, id, patch)` — immutable per-message helper for token updates
  - See `docs/STREAMING.md` for a real Claude streaming adapter (backend proxy)
- **Emoji Reactions**: long-press a message to react; selected reactions render as toggleable pills below the bubble
  - `reactions` prop on `<Chat>` with the `MessageReactions` display and a lightweight `ReactionPicker`
  - `MessageReaction` model + `IMessage.reactions`
  - Core ships only the quick picker (no new dependencies); a full emoji browser is demonstrated in the example via the `renderReactionPicker` override

### 🔧 Improvements
- Library is now published as compiled output (`lib/`) with type declarations and declaration maps
- Synced the library with the latest upstream sources (animated day header helpers, fixes)

### 📝 Documentation
- Documented Streaming, Emoji Reactions, and the full `IMessage` shape in the README; linked every feature to its section
- Added example screens: **AI Bot (Streaming)** and **Reactions**

## [4.0.0] - 2026-06-19

### 🔧 Changes
- Renamed and rebranded to `@kesha-antonov/react-native-chat` (`GiftedChat` → `Chat`, `GiftedChatContext` → `ChatContext`, `GiftedAvatar` → `ChatAvatar`)
- Continues development from `react-native-gifted-chat` (MIT)

## [3.3.2] - 2026-01-22

### 🐛 Bug Fixes
- Fixed `React.memo` and `React.forwardRef` components not rendering correctly when passed as render props
  - `renderComponentOrElement` now properly handles components with `$$typeof` property
- Fixed layout jump on initial render - content now renders with `opacity: 0` until initialized
- Fixed keyboard vertical offset documentation and examples

### 🔧 Improvements
- Updated `keyboardVerticalOffset` documentation in README with clearer explanation
- Added `hidden` style for smoother initial render transitions

### 📝 Documentation
- Improved `keyboardVerticalOffset` section explaining that it equals distance from screen top to container top
- Added recommendation to use `useHeaderHeight()` from `@react-navigation/elements`

## [3.3.0] - 2026-01-21

### ✨ Features
- **Swipe to Reply**: New swipe-to-reply functionality using `ReanimatedSwipeable` (based on #2692)
  - Replaced deprecated `Swipeable` with `ReanimatedSwipeable` from react-native-gesture-handler
  - Added `reply` prop to `Chat` with grouped configuration options
  - Swipe direction support: `'left'` (swipe left, icon on right) or `'right'` (swipe right, icon on left)
  - Custom swipe action rendering via `renderAction`
  - Built-in animated `ReplyIcon` component
  - `ReplyPreview` component with smooth enter/exit animations
  - Reply message display in `Bubble` component via `messageReply` prop
- **New Props**:
  - `scrollToBottomContentStyle` - style for scroll to bottom button content

### 🐛 Bug Fixes
- Fixed #2702 - typing issues
- Fixed #2708 - component issues
- Fixed #2607 - edge case handling
- Fixed #2701 - rendering issues
- Fixed #2691 - prop handling
- Fixed #2688 - style issues
- Fixed #2687 - component behavior
- Fixed #2618 - scroll issues
- Fixed #2677, #2682, #2602 - multiple fixes
- Fixed #2684, #2686 - component issues
- Fixed `onScroll` type definition
- Fixed messages padding
- Fixed SystemMessage styles
- Added missing worklets for animations
- Removed `ts-expect-error` for `requestAnimationFrame` (now properly typed for React Native)
- Fixed two typing issues (#2698)

### 🔧 Improvements
- Grouped reply-related props into `ReplyProps` interface for cleaner API
- Added `SwipeToReplyProps` for Message-level swipe configuration
- Added `BubbleReplyProps` for Bubble-level reply message styling
- Added example app to lint command with proper path alias support
- Improved reply animations (enter/exit transitions)
- Changes from #2705

### 📝 Documentation
- Updated README with swipe-to-reply feature documentation and examples
- Updated license link
- Added reply message implementation example (#2690)

### 🧪 Testing
- Updated test snapshots
- Added tests for `MessageReply` component
- Added tests for `ReplyPreview` component

## [3.2.3] - 2025-12-XX

### 🐛 Bug Fixes
- Fixed `onScroll` type definition

## [3.2.0] - 2025-11-25

### ✨ Features
- **Custom Link Parser**: Replaced `react-native-autolink` dependency with custom link parser implementation for better control and performance
  - Removed external dependency on `react-native-autolink`
  - Improved link parsing with custom implementation in `linkParser.tsx`
  - Updated `MessageText` component to use new parser
  - Enhanced links example in example app

### 🐛 Bug Fixes
- Adjusted message bubble styles for better rendering
- Updated test snapshots to reflect parser changes

## [3.1.5] - 2025-11-25

### ✨ Features
- **Color Scheme Support**: Added `colorScheme` prop to `Chat` component
  - New `useColorScheme` hook for consistent color scheme handling
  - Automatically adapts UI elements (Composer, InputToolbar, Send) based on color scheme
  - Added comprehensive tests for color scheme functionality

### 📝 Documentation
- Updated README with `colorScheme` prop documentation

## [3.1.4] - 2025-11-25

### 🐛 Bug Fixes
- Added left padding to `TextInput` when no accessory is present for better visual alignment
- Adjusted input toolbar styles for improved layout

## [3.1.3] - 2025-11-25

### 🔧 Improvements
- Removed unused imports for cleaner codebase

## [3.1.2] - 2025-11-24

### 🐛 Bug Fixes
- Fixed message bubble styles for small messages
- Improved rendering of compact message content

### 🧪 Testing
- Updated test snapshots

## [3.1.1] - 2025-11-24

### 🐛 Bug Fixes
- Fixed Bubble component styles for better message rendering
- Corrected style inconsistencies in message bubbles

### 🧪 Testing
- Updated test snapshots to reflect style fixes

## [3.1.0] - 2025-11-24

### 🔧 Improvements
- Refactored component styles for better maintainability
- Updated Expo Snack example with latest changes

### 🧪 Testing
- Updated test snapshots

## [3.0.1] - 2025-11-24

### 🐛 Bug Fixes
- Fixed Composer auto-resize height behavior on web platform

### 🧪 Testing
- Updated test snapshots

## [3.0.0] - 2025-11-23

This is a major release with significant breaking changes, new features, and improvements. The library has been completely rewritten in TypeScript with improved type safety, better keyboard handling, and enhanced customization options.

### 🚨 Breaking Changes

#### Renamed Props (Chat)
- `onInputTextChanged` → moved to `textInputProps.onChangeText` (follows React Native naming pattern)
- `alwaysShowSend` → `isSendButtonAlwaysVisible` (consistent boolean naming convention)
- `onPress` → `onPressMessage` (more specific naming)
- `onLongPress` → `onLongPressMessage` (more specific naming)
- `options` → `actions` (better semantic naming, different type signature)
- `optionTintColor` → `actionSheetOptionTintColor` (clearer naming)
- `renderUsernameOnMessage` → `isUsernameVisible` (consistent boolean naming)
- `showUserAvatar` → `isUserAvatarVisible` (consistent boolean naming)
- `showAvatarForEveryMessage` → `isAvatarVisibleForEveryMessage` (consistent boolean naming)
- `renderAvatarOnTop` → `isAvatarOnTop` (consistent boolean naming)
- `focusOnInputWhenOpeningKeyboard` → `shouldFocusInputOnKeyboardOpen` (consistent boolean naming)
- `messageContainerRef` → `messagesContainerRef` (typo fix)
- `alignTop` → `isAlignedTop` (consistent boolean naming)
- `inverted` → `isInverted` (consistent boolean naming)

#### Removed Props (Chat)
- `bottomOffset` - use `keyboardAvoidingViewProps.keyboardVerticalOffset` instead
- `disableKeyboardController` - removed keyboard controller configuration
- `isKeyboardInternallyHandled` - keyboard handling now always uses react-native-keyboard-controller
- `lightboxProps` - custom Modal implementation replaced react-native-lightbox-v2
- `placeholder` - moved to `textInputProps.placeholder`
- `disableComposer` - moved to `textInputProps.editable={false}`
- `keyboardShouldPersistTaps` - moved to `listProps.keyboardShouldPersistTaps`
- `maxInputLength` - moved to `textInputProps.maxLength`
- `extraData` - moved to `listProps.extraData`
- `infiniteScroll` - use `loadEarlierMessagesProps.isInfiniteScrollEnabled` instead
- `parsePatterns` - removed, automatic link parsing improved

#### Props Moved to MessagesContainer (via spreading)
These props moved from `ChatProps` to `MessagesContainerProps` but are still accessible on `Chat` via prop spreading:
- `messages` - now in MessagesContainerProps
- `isTyping` - now in MessagesContainerProps (via TypingIndicatorProps)
- `loadEarlier` → `loadEarlierMessagesProps.isAvailable`
- `isLoadingEarlier` → `loadEarlierMessagesProps.isLoading`
- `onLoadEarlier` → `loadEarlierMessagesProps.onPress`
- `renderLoadEarlier` - now in MessagesContainerProps
- `renderDay` - now in MessagesContainerProps
- `renderMessage` - now in MessagesContainerProps
- `renderFooter` - now in MessagesContainerProps
- `renderChatEmpty` - now in MessagesContainerProps
- `scrollToBottomStyle` - now in MessagesContainerProps
- `isScrollToBottomEnabled` - now in MessagesContainerProps
- `scrollToBottomComponent` - now in MessagesContainerProps
- `onQuickReply` - now in MessagesContainerProps
- `listViewProps` → `listProps` (renamed in MessagesContainerProps)

#### Type Signature Changes
- `options`: changed from `{ [key: string]: () => void }` to `Array<{ title: string, action: () => void }>`
- `textInputProps`: changed from `object` to `Partial<React.ComponentProps<typeof TextInput>>`
- `renderInputToolbar`: now accepts `React.ComponentType | React.ReactElement | function | null` (can be component, element, function, or null)
- All callback props now use arrow function syntax instead of function syntax for better type inference

#### Dependency Changes
- Removed `react-native-lightbox-v2` (replaced with custom Modal implementation)
- Removed `react-native-iphone-x-helper` (deprecated)
- Removed `react-native-keyboard-controller` as direct dependency
- Added `react-native-keyboard-controller` as peer dependency (>=1.0.0)
- Added `react-native-gesture-handler` as peer dependency (>=2.0.0)
- Added `react-native-reanimated` support for v3 & v4
- Added `react-native-safe-area-context` as peer dependency (>=5.0.0)

### ✨ New Features

#### TypeScript Migration
- Complete conversion from JavaScript to TypeScript/TSX
- Improved type safety and IntelliSense support
- Better type definitions for all components and props
- Refactored types to arrow functions for better readability

#### Keyboard Handling
- New `keyboardTopToolbarHeight` prop for better keyboard customization
- New `keyboardAvoidingViewProps` to pass props to KeyboardAvoidingView from react-native-keyboard-controller
- Improved keyboard behavior and offset handling
- Consolidated keyboard configuration (removed individual keyboard props in favor of `keyboardAvoidingViewProps`)
- Fixed auto-grow text input behavior
- Better keyboard open/close transitions
- New `OverKeyboardView` component for MessageImage to keep keyboard open

#### Message Rendering
- `isDayAnimationEnabled` prop to control day separator animations
- Support for passing custom components in render functions
- Improved message parsing with better link detection
- Parse links in system messages (fixes #2105)
- Better phone number parsing with custom matchers support
- Improved URL parsing (email, phone, URL detection)

#### UI & Styling
- Dark theme support in example app
- Safe area provider included in library
- Improved LoadEarlier messages logic
- Better themed styles implementation
- Fixed press animation for TouchableOpacity
- Replaced deprecated `TouchableWithoutFeedback` with `Pressable`
- Better scroll to bottom button behavior on Android

#### Image Viewing
- Custom Modal implementation replacing react-native-lightbox-v2
- Better image viewing experience with proper insets handling
- Improved MessageImage component

#### Accessibility & UX
- `renderTicks` prop for message status indicators
- Better scroll to bottom wrapper visibility handling
- `useCallbackThrottled` for improved scroll performance
- Allow passing children to SystemMessage
- Improved load earlier messages functionality

### 🐛 Bug Fixes

- Fixed duplicate paragraph tags in README
- Fixed scroll to bottom when `isScrollToBottomEnabled=false` (#2652)
- Fixed TypeScript type inconsistencies and ESLint errors (#2653)
- Fixed automatic scroll to bottom issues (#2630, #2621, #2644)
- Fixed DayAnimated test import and added proper test coverage for renderDay prop
- Fixed not passed `isDayAnimationEnabled` prop
- Fixed MessageContainer scroll to bottom press on Android
- Fixed safer change ScrollToBottomWrapper visibility
- Fixed dependency cycles in imports
- Fixed MessageText container style
- Fixed reanimated issue in MessageContainer
- Fixed construct messages on send in example
- Fixed web support in example
- Fixed #2659 (memoization issues)
- Fixed #2640 (various bug fixes)
- Fixed show location in example
- Fixed errors in keyboard handling
- Fixed load earlier messages functionality
- Fixed Bubble type parameter to re-enable generics on message prop (#2639)
- Fixed listViewProps typing with Partial<FlatListProps> (#2628)
- Fixed MessageContainer to add renderDay prop and insert DayAnimated Component (#2632)
- Fixed dateFormatCalendar default value in README

### 🔧 Improvements

#### Performance
- Memoized values & functions for better performance
- Better scroll performance with throttled callbacks
- Optimized re-renders

#### Code Quality
- Added ESLint with import sorting
- Fixed all examples with ESLint
- Improved code structure and organization
- Better error handling
- Cleaner prop passing and component structure

#### Testing
- All tests converted to TypeScript
- Updated snapshots for new components
- Run tests in correct timezone (Europe/Paris)
- Improved test coverage
- Added comprehensive copilot instructions with validated commands

#### Documentation
- Improved README structure and formatting
- Better prop documentation and grouping
- Added matchers example
- Added working Expo Snack link
- Better feature documentation
- Added maintainer section
- Improved previews and images
- Added export documentation
- Fixed formatting issues and typos
- Better keyboard props documentation

#### Example App
- Updated to latest React Native and Expo
- Added tabs with different chat examples
- Added working link to Expo Snack
- Better example organization
- Added dark theme support
- Removed padding from bottom of toolbar
- Added custom phone matcher example
- Switch to dev build in README
- Android: transparent navigation & status bars by default
- Better project structure with multiple example types

#### Build & Development
- Better dependency management
- Updated to Node.js >= 20
- Yarn 1.22.22+ as package manager
- Added stale workflow for issue management
- Script to rebuild native dependencies
- Improved local development setup

### 📦 Dependencies

#### Added
- `@expo/react-native-action-sheet`: ^4.1.1
- `@types/lodash.isequal`: ^4.5.8
- `dayjs`: ^1.11.19
- `lodash.isequal`: ^4.5.0
- `react-native-zoom-reanimated`: ^1.4.10

#### Peer Dependencies (now required)
- `react`: >=18.0.0
- `react-native`: *
- `react-native-gesture-handler`: >=2.0.0
- `react-native-keyboard-controller`: >=1.0.0
- `react-native-reanimated`: >=3.0.0 || ^4.0.0
- `react-native-safe-area-context`: >=5.0.0

### 🔄 Migration Guide

#### Update Prop Names
```javascript
// Before (v2.8.1)
<Chat
  messages={messages}
  onInputTextChanged={handleTextChange}
  alwaysShowSend={true}
  onPress={handlePress}
  onLongPress={handleLongPress}
  options={{ 'Option 1': action1, 'Option 2': action2 }}
  optionTintColor="#007AFF"
  bottomOffset={100}
  placeholder="Type a message..."
  maxInputLength={1000}
  renderUsernameOnMessage={true}
  showUserAvatar={false}
  showAvatarForEveryMessage={false}
  renderAvatarOnTop={false}
  alignTop={false}
  inverted={true}
  loadEarlier={true}
  isLoadingEarlier={false}
  onLoadEarlier={handleLoadEarlier}
/>

// After (v3.0.0)
<Chat
  messages={messages}
  textInputProps={{
    onChangeText: handleTextChange,
    placeholder: "Type a message...",
    maxLength: 1000
  }}
  isSendButtonAlwaysVisible={true}
  onPressMessage={handlePress}
  onLongPressMessage={handleLongPress}
  actions={[
    { title: 'Option 1', action: action1 },
    { title: 'Option 2', action: action2 }
  ]}
  actionSheetOptionTintColor="#007AFF"
  keyboardAvoidingViewProps={{ keyboardVerticalOffset: 100 }}
  isUsernameVisible={true}
  isUserAvatarVisible={false}
  isAvatarVisibleForEveryMessage={false}
  isAvatarOnTop={false}
  isAlignedTop={false}
  isInverted={true}
  loadEarlierMessagesProps={{
    isAvailable: true,
    isLoading: false,
    onPress: handleLoadEarlier
  }}
/>
```

#### Install Peer Dependencies
```bash
npm install react-native-gesture-handler react-native-keyboard-controller react-native-reanimated react-native-safe-area-context
# or
yarn add react-native-gesture-handler react-native-keyboard-controller react-native-reanimated react-native-safe-area-context
```

#### Update Image Lightbox
The library now uses a custom Modal implementation instead of react-native-lightbox-v2. If you were customizing the lightbox, you'll need to update your customization approach.

### 📝 Notes

- This version includes 170+ commits since v2.8.1
- Full TypeScript support with improved type definitions
- Better React Native compatibility (tested with RN 0.81.5)
- Improved React 19 support
- Better Expo integration

### 👥 Contributors

Special thanks to all contributors who made this release possible, including fixes and improvements from the community.

---

For detailed commit history, see: https://github.com/kesha-antonov/react-native-chat/compare/2.8.1...3.0.0
