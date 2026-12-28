---
title: "Chat list"
sidebar_label: "Chat list"
sidebar_position: 8
description: "ChatList renders the list of chats: search, a selection bar, an Archived Chats folder, swipe to archive, draggable pinned chats and unread counters."
head_title: "React Native Chat List: Search, Archive, Swipe, Pins"
keywords: ["react native chat list", "react native conversation list"]
---

Most apps are a list of chats plus the chats themselves. `ChatList` is the list: map your backend's conversations to `ChatListItem` and wire the callbacks, and you get a messenger's main screen:

- a header with search, and a selection bar (pin, mute, archive, delete) after a long-press
- an "Archived Chats" folder, and swipe to archive
- pinned chats first, which you drag into a new order (with reorder handles while selecting)
- unread counters, typing and drafts, a loading placeholder and a new-chat button

```tsx
import { Chat, ChatList, ChatListItem } from '@kesha-antonov/react-native-chat'

const chats: ChatListItem[] = conversations.map(c => ({
  id: c.id,
  title: c.name,
  avatar: c.photoUrl,
  kind: c.isGroup ? 'group' : 'private',
  lastMessage: c.lastMessage,        // an IMessage: preview, time and your sent/read checks
  unreadCount: c.unread,
  isPinned: c.pinned,                // pinned chats show first, in the order you pass them
  isMuted: c.muted,
  isArchived: c.archived,
  isOnline: c.online,                // green dot on the avatar
  isVerified: c.verified,            // check badge after the name
  typingUsers: c.typing,             // User[]
  typingAction: c.action,            // 'typing' | 'recordingVoice' | 'sendingPhoto' | ...
  draft: drafts[c.id],
}))

<ChatList
  chats={chats}
  user={me}
  isLoading={!loaded}
  onPressChat={chat => navigation.navigate('Chat', { id: chat.id })}
  onPressNewChat={() => navigation.navigate('NewChat')}
  onPinChats={(selected, isPinned) => api.pin(selected.map(c => c.id), isPinned)}
  onMuteChats={(selected, isMuted) => api.mute(selected.map(c => c.id), isMuted)}
  onArchiveChats={(selected, isArchived) => api.archive(selected.map(c => c.id), isArchived)}
  onDeleteChats={selected => api.delete(selected.map(c => c.id))}
  onReorderPinnedChats={ids => api.setPinnedOrder(ids)}
/>
```

Each action appears only when its callback is passed. The list is controlled: update `chats` from your backend and it follows. For a prototype, `useChatList` keeps the chats in local state and returns the handlers:

```tsx
const list = useChatList(initialChats)
<ChatList chats={list.chats} user={me} {...list.handlers} onPressChat={openChat} />
// later: list.receiveMessage(chatId, message), list.markRead(chatId), list.upsertChat(chat)
```

| Prop | What it does |
| --- | --- |
| `chats` | Every chat, archived ones included |
| `user` | You: "You:" in groups and the checks on your own last messages |
| `onPressChat` / `onLongPressChat` | A tap; a long-press (default: select) |
| `onPinChats` / `onMuteChats` / `onArchiveChats` / `onDeleteChats` | Selection actions; archive also by swiping a row |
| `onReorderPinnedChats` | Turns on dragging pinned chats; receives the new order of ids |
| `onPressNewChat` | Shows the new-chat button |
| `isLoading` | The loading placeholder |
| `isSortEnabled` | Pinned first, then by newest message (default `true`) |
| `isDeleteConfirmed` / `isSwipeEnabled` | Ask before deleting; swipe to archive (both default `true`) |
| `isHeaderVisible` / `title` / `renderHeaderRight` / `isTopInsetApplied` | The built-in header (hide it to use your navigator's) |
| `headerRightPosition` | `renderHeaderRight` before the search button (default) or `'afterSearch'`, e.g. for a close button |
| `timeFormat` / `dateFormat` | dayjs formats for a row's time today (`'HH:mm'` for a 24-hour clock) and its date before this week (`'DD.MM.YY'`) |
| `isSearchEnabled` / `filterChat` / `onSearchChange` | Search; a custom match; a server-side search |
| `isArchiveOpen` / `onArchiveOpenChange` | Control which list shows |
| `onSelectionModeChange` | Called with `true` when the first chat is selected and `false` when the selection ends |
| `renderChat` / `renderEmpty` / `listProps` / `style` | A custom row (`ChatListCell` is the built-in one), the empty text, FlatList props (`onEndReached`, `refreshControl`...) |
| `appearance` / `theme` / `darkTheme` / `colorScheme` / `locale` / `labels` / `icons` | As on `Chat` (pass the same `appearance` to `Chat`, `ChatList` and `ChatHeader`); the list's colors are `theme.chatList` |

`ChatListCell`, `ChatListAvatar`, `ChatListShimmer`, `sortChats`, `getChatPreview` and `formatChatListDate` are exported for building your own row or screen. To change part of the built-in row, return `<ChatListCell {...props} renderPreview={content => ...} renderUnreadCount={count => ...} />` from `renderChat`: `renderPreview` wraps the message line (not the typing or draft line) and gets the built-in one, `renderUnreadCount` draws the unread counter in place of the badge. A chat's `avatarId` picks its initials color by another id, e.g. the other person's, so the color matches theirs in the chat.

`ChatHeader` is the chat screen's bar to match: back arrow, a 42 avatar, the name with a status line under it ("online" and "typing" in the accent color) and your buttons at the end, in `theme.chatList`'s header colors.

```tsx
<ChatHeader
  title='Anna Petrova'
  subtitle={isOnline ? 'online' : 'last seen recently'}
  isSubtitleActive={isOnline}
  typingUsers={typingUsers}
  avatar={{ id: chat.id, uri: chat.avatar }}
  onBack={navigation.goBack}
  onPressTitle={openProfile}
  renderRight={() => <CallButton />}
/>
```
