---
title: "Guides"
sidebar_label: "Guides"
sidebar_position: 7
description: "Guides for React Native Chat: chat list, swipe to reply, streaming AI messages, emoji reactions, link parsing, long-press actions, theming and i18n."
head_title: "React Native Chat Guides: Links, Menu, i18n, Status"
keywords: ["react native chat guides", "react native chat ui tutorial"]
---

## Chat List {#chatlist}

ChatList renders the list of chats: search, a selection bar, an Archived Chats folder, swipe to archive, draggable pinned chats and unread counters. Read the guide: [Chat list](./chat-list.md).

## Reply to Messages {#replytomessages}

Swipe on a message to reply to it: a reply preview in the input toolbar and the replied message above the new bubble. Props, structure and examples. Read the guide: [Reply to messages](./reply-to-messages.md).

## Maintaining Scroll Position (AI Chatbots) {#maintainingscrollpositionaichatbots}

<details>
<summary><strong>Keep the reading position while long answers stream in</strong></summary>

The list follows new content only while it is at the newest message. Scrolled up, the reading position stays put while a long answer streams in or new messages arrive, and the scroll-to-bottom button counts them. Both are Legend List behaviours (`maintainScrollAtEnd`, `maintainVisibleContentPosition`) that the chat turns on; override them through `listProps`:

```tsx
// Never follow new content, even at the newest message
<Chat listProps={{ maintainScrollAtEnd: false }} />
```

</details>

## Streaming (AI) Messages {#streamingaimessages}

Render AI assistant replies token by token in React Native: useStreamingMessages, a blinking caret, a Stop control and markdown rendering for replies. Read the guide: [Streaming AI messages](./streaming-ai-messages.md).

## Emoji Reactions {#emojireactions}

Long-press a message to open a quick emoji picker; reactions render as pills in the bubble and toggle on tap. Wiring up the toggle and the prop list. Read the guide: [Emoji reactions](./emoji-reactions.md).

## Smart Link Parsing {#smartlinkparsing}

<details>
<summary><strong>URLs, emails, phones, hashtags and mentions</strong></summary>

Message text is automatically scanned for URLs, emails, and phone numbers (of five digits or more, not dates or numbers with a currency symbol); hashtags and mentions are opt-in. Configure it via `messageTextProps`:

```tsx
<Chat
  messageTextProps={{
    url: true,        // default true
    email: true,      // default true
    phone: true,      // default true
    hashtag: true,    // default false
    mention: true,    // default false
    hashtagUrl: 'https://example.com/hashtag',
    mentionUrl: 'https://example.com',
    linkStyle: { left: { color: '#1d9bf0' }, right: { color: '#fff' } },
    onPress: (message, url, type) => {
      // type: 'url' | 'email' | 'phone' | 'mention' | 'hashtag'
      // The URL comes from the sender: open only schemes you trust.
      if (isSafeLinkUrl(url))
        Linking.openURL(url)
    },
  }}
/>
```

For full control, pass custom `matchers` (`{ type, pattern, getLinkUrl?, getLinkText?, renderLink?, onPress? }[]`) to add or override patterns. See the Links example in the [example app](./example-app.md).

Without an `onPress`, a link opens only when its scheme is `http`, `https`, `mailto`, `tel` or `sms`; see [Security](./security.md).

</details>

## Message actions (long-press context menu) {#messageactionslongpresscontextmenu}

<details>
<summary><strong>Floating menu</strong></summary>

Long-press a message to open a context menu beside your finger. It opens by default with these actions: **Reply**, **Copy** (with `expo-clipboard` or `@react-native-clipboard/clipboard` installed), **Forward**, **Pin / Unpin**, **Edit** (your own text messages), **Select** and **Delete** - Forward, Pin, Edit and Delete appear once you pass `onForwardMessage`, `onPinMessage`, `onEditMessage` and `onDeleteMessage`. **Select** starts multi-select: check circles beside the messages and a Copy / Forward / Delete bar in the composer's place (see `onSelectionChange`). When reactions are enabled, a reactions row is shown on top of the menu automatically.

```tsx
<Chat
  messages={messages}
  onSend={onSend}
  user={user}
  onEditMessage={(message, text) => setMessages(prev => prev.map(m => m._id === message._id ? { ...m, text } : m))}
  onDeleteMessage={message => setMessages(prev => prev.filter(m => m._id !== message._id))}
/>
```

To change the set, pass `messageActions`. A function receives the built-in actions for the message (each with its `key`), so you can add, drop or reorder; an array replaces them. `defaultMessageActions` picks the built-ins by key, or turns them off with `false`.

```tsx
<Chat
  messageActions={(message, defaults) => [
    ...defaults.filter(action => action.key !== 'forward'),
    { label: 'Report', icon: ({ color, size }) => <Flag color={color} size={size} />, onPress: () => report(message) },
  ]}
/>
```

After 0.4s the menu opens with a haptic (if `expo-haptics` is installed). The message neither shrinks nor lifts - the chat dims under a black 0.2 scrim and the pressed message stays lit where it is. The menu - a 200-wide card of 48pt rows with icons, in `theme.contextMenu` colors - opens with its right edge just left of your finger and its top at it, unrolling from the top while each row drops into place. The reactions bar above it pops out from its right end with a slight overshoot, with a "thought bubble" tail; reactions you already picked sit smaller in a circle, and the chevron at its end grows the bar into the emoji panel. A picked reaction grows and flies into the message's reaction pill; an action runs once the menu has closed; a tap on the backdrop closes it all. Every animation runs on Reanimated and follows the system Reduce Motion setting. The reaction-only picker (`reactions` without `messageActions`) is the same overlay without actions.

A fully custom menu - each item is `{ key?, label, icon?, onPress, destructive? }`:

```tsx
import { setStringAsync } from 'expo-clipboard'
import { Copy, Trash2 } from 'lucide-react-native' // optional icons

<Chat
  messageActions={message => [
    { label: 'Copy', icon: ({ color, size }) => <Copy color={color} size={size} />, onPress: () => setStringAsync(message.text) },
    { label: 'Delete', icon: ({ color, size }) => <Trash2 color={color} size={size} />, destructive: true, onPress: () => deleteMessage(message) },
  ]}
/>
```

`ContextMenu` is exported for custom pickers and menus. Beyond `visible`, `items`, `onDismiss` (called once its exit has played), `position` and the bubble's box (`pageX`, `pageY`, `bubbleWidth`, `bubbleHeight`), it takes these optional props:

- **`reactions`** _(Object)_ - `{ emojis, onSelect, selected?, containerStyle?, emojiStyle?, renderAccessory?, renderExpandedPicker?, renderReactionIcon? }`. `selected` lists the reactions the user already picked (drawn smaller, in a circle); `renderAccessory` adds content at the end of the bar; `renderExpandedPicker` adds the expand button and the panel it opens; `renderReactionIcon` draws the reactions as icons (see `reactions.renderExpandedPicker` and `reactions.renderReactionIcon` above)
- **`touchX`**, **`touchY`** _(Number)_ - Where the finger was, in window coordinates; the menu opens beside it (beside the bubble's middle without them)
- **`reactionTarget`** _(`{ x, y }`)_ - Where a picked reaction lands: the center of its pill's emoji, relative to the bubble's box (`pageX`, `pageY`). Without it the pick lands where a message's first pill sits
- **`messagePreview`** _(ReactNode)_ - The copy of the message drawn above the scrim in place; pass the one a custom picker receives
- **`children`** _(ReactNode)_ - Drawn above everything else in the overlay, e.g. a full emoji sheet

> **Note:** This library no longer depends on `@expo/react-native-action-sheet`. Prefer `messageActions` above. If you specifically want a native action sheet, install it yourself, wrap your tree in `ActionSheetProvider`, and either call `useActionSheet()` in your own `onLongPressMessage` or pass an `actionSheet` prop - the `actionSheet` prop / `context.actionSheet()` escape hatch still works when you provide an implementation. The composer "+" actions use the built-in themed `AttachmentSheet` and need no setup.

</details>

## Interactive content inside bubbles (video players, maps) {#interactivecontentinsidebubblesvideoplayersmaps}

<details>
<summary><strong>Keeping native controls tappable</strong></summary>

When `reactions` or `messageActions` are enabled, the long-press surface spans the **whole message row** - the bubble *and* the empty space beside it. (A tap gesture is added on top only when `onPressMessage` is set.) Those recognizers do not cancel touches on native subviews, so a `react-native-video` / `expo-video` player rendered through `renderMessageVideo` keeps its native `controls` interactive.

If a message must own every touch that lands on it, set `isMessageGestureEnabled` to `false` for it. The gesture surface then drops *behind* the bubble: the bubble's content takes its touches, and long-pressing the row next to the bubble still opens the picker - so reactions are never lost for that message.

```tsx
<Chat
  reactions={{ isEnabled: true, onReactionPress }}
  renderMessageVideo={props => <Video source={{ uri: props.currentMessage.video }} controls style={styles.video} />}
  // the video owns its controls; long-press beside the bubble still reacts
  isMessageGestureEnabled={message => !message.video}
/>
```

</details>

## Theming & Dark Mode {#themingdarkmode}

Theme the chat with the appearance prop and the theme and darkTheme tokens: four built-in appearances, token groups and switching at runtime. Read the guide: [Theming and dark mode](./theming.md).

## Localization (i18n) {#localizationi18n}

<details>
<summary><strong>Built-in translations and label overrides</strong></summary>

All built-in UI strings (composer placeholder, send/cancel, load earlier, today, voice/video/location labels, slide-to-cancel, reply/edit banner, camera-permission text, the scroll-to-bottom button, photos and who wrote a message for screen readers) route through a label table. Built-in translations ship for `es`, `fr`, `de`, `ru`, `zh`, `ar`, `pt`, `ja`, `ko`, `it`, `tr`, `hi`, `nl`, `pl` and `id`, with English as the default, selected by the existing `locale` prop. A regional tag falls back to its base language, so `pt-BR` resolves to `pt`. Override any individual string with `labels`:

```tsx
<Chat
  locale="fr"                       // pick a built-in translation
  labels={{ placeholder: 'Votre message...' }}  // override any string
  {...props}
/>
```

Right-to-left layout follows the locale (Arabic, Hebrew, Persian, Urdu and a few others) and is always on in an app that is right-to-left itself (`I18nManager.isRTL`). `forceRTL` overrides the guess: `true` for an RTL language not in that set, `false` to keep a left-to-right layout.

Exported helpers: `ChatLabels` (type), `defaultLabels`, `translations`, `resolveLabels`, and the `useLabels` hook for reading the resolved labels in custom components.

</details>

## Message Status {#messagestatus}

<details>
<summary><strong>Tick indicators for sent / delivered / read</strong></summary>

Set `sent`, `received`, `pending` or `isFailed` on a message to show its delivery status. The status is yours to set: add a message with `pending: true` in `onSend`, then set `sent` and `received` as your backend confirms. Every outgoing message shows it, voice notes, round notes, files and photos included. They render beside the time: one check once sent, two once received (read), a spinning clock while pending, a red badge when sending failed. `isEdited` or `editedAt` prefix the time with "edited":

```tsx
const message: IMessage = {
  _id: 1,
  text: 'Delivered!',
  createdAt: new Date(),
  user: { _id: 1 },
  sent: true,
  received: true,
}
```

Customize the indicators with `renderTicks` (full override) or `tickStyle` (style only):

```tsx
<Chat
  renderTicks={message => (message.received ? <MyReadIcon /> : null)}
  tickStyle={{ color: '#1d9bf0' }}
/>
```

</details>

## TypeScript {#typescript}

<details>
<summary><strong>Generic over your own message type</strong></summary>

Chat ships complete type definitions and is generic over your message type. Extend `IMessage` to add custom fields and everything stays typed end to end:

```tsx
import { Chat, IMessage } from '@kesha-antonov/react-native-chat'

interface MyMessage extends IMessage {
  reactions?: { emoji: string, userIds: (string | number)[], count?: number }[]
}

<Chat<MyMessage>
  messages={messages}
  onSend={msgs => {/* msgs is typed as MyMessage[] */}}
  user={{ _id: 1 }}
/>
```

</details>

## Building blocks {#buildingblocks}

<details>
<summary><strong>Lower-level components and helpers</strong></summary>

`Chat` is assembled from exported parts, so you can reuse them in your own screens or render props:

- **Rows and bubbles**: `Message`, `Bubble`, `MessageText`, `MessageImage`, `MessageVideo`, `MessageAudio`, `MessageFile`, `MessageLocation`, `MessageReply`, `SystemMessage`, `Day`, `Time`, `Avatar`, `ChatAvatar`, `UnreadSeparator`, `ChatEmpty`, `LinkPreviewCard`, `MediaCard`, `VideoTransferOverlay`, `RoundVideoNote`
- **Photo viewer**: `MediaViewer` (`items`, `initialIndex`, `onClose`, `renderPage`, `imageProps`) is the full-screen viewer `Chat` opens, for photos of your own: mount it while it is open and unmount it from `onClose`. `MediaViewerPage` is its zoomable photo page
- **Composer**: `InputToolbar`, `Composer`, `Send`, `Actions`, `ReplyPreview`, `EmojiGrid`, `AttachmentMenu`, `AttachmentSheet`. An `EmojiGrid` kept mounted in a panel of your own takes `isOpen`: pass `false` while the panel is closed, and each open starts without a search and with the recents sorted again
- **Voice and video**: `VoiceMessageInput`, `WaveformPlayer`, `VoiceWaveform`, `VoiceMessageView`, `VideoRecordButton`, `VideoNoteRecorder`, with `isVoiceRecordingAvailable`, `isWaveformAvailable`, `isVideoRecordingAvailable`, `isVisionCameraAvailable`
- **`VoiceWaveform`**: a voice note's bars on their own, for a custom audio bubble or a player of your own. It draws and plays nothing: `<VoiceWaveform waveform={message.waveform} color='#b0b0b0' playedColor='#0a84ff' progress={position / duration} onSeek={fraction => player.seekTo(fraction * duration)} />`. `waveform` takes the same values as `IMessage.waveform` (a flat line without it), `progress` is 0..1, and `onSeek(fraction)` makes it tappable; a seekable waveform needs a `GestureHandlerRootView` above it, which `Chat` provides. `accessibilityLabel` defaults to `'seek'`
- **Menus and status**: `ContextMenu`, `TypingStatus` (`getTypingText`), `StreamingCursor`, `MarkdownMessageText` (`isMarkdownAvailable`), `BasicMarkdown`
- **Lists**: `MessagesContainer`, `ChatList`, `ChatListCell`, `ChatListAvatar`, `ChatListShimmer`
- **Hooks**: `useTheme`, `useThemedStyles`, `useColorScheme`, `useIcons`, `useLabels`, `useIsRTL`, `useChatContext`, `useStreamingMessages`, `useChatMessages`, `useChatList`, `useMediaTransfer`, `useIsMessageViewable`
- **Helpers**: `toggleReaction`, `getChatCapabilities`, `buildAttachmentMessages`, `getAttachmentTabs`, `formatFileSize`, `findFirstUrl`, `isSafeLinkUrl`, `isSafeMediaUrl`, `countEmojiOnly`, `isRTLLocale`, `mirrorPosition`, `formatChatListDate`, `getChatPreview`, `sortChats`, `matchesChatQuery`, `DEFAULT_MESSAGE_ACTION_KEYS`, `EMOJI_CATEGORY_KEYS`, `DEFAULT_RECENT_EMOJIS`

Components rendered outside `Chat` need a `GestureHandlerRootView` above them.

</details>
