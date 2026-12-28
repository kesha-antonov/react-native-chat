---
title: "Migrating from Gifted Chat"
sidebar_label: "Migration"
sidebar_position: 4
description: "Move from react-native-gifted-chat: the same IMessage, most props unchanged, a command for the renames, and the defaults that behave differently."
head_title: "Migrate from react-native-gifted-chat: Steps and Codemod"
keywords: ["migrate gifted chat", "gifted chat codemod"]
---

The `IMessage` model and most props keep their names. Migrating is a package swap, renaming the `GiftedChat*` identifiers, and a look at the defaults that changed.

## What to rename

```bash
yarn remove react-native-gifted-chat
yarn add @kesha-antonov/react-native-chat
```

| react-native-gifted-chat | @kesha-antonov/react-native-chat |
| --- | --- |
| `react-native-gifted-chat` | `@kesha-antonov/react-native-chat` |
| `GiftedChat` | `Chat` |
| `GiftedAvatar` | `ChatAvatar` |
| `GiftedChatContext` | `ChatContext` |
| `IMessage`, `User`, `useChatContext`, … | unchanged |

This command does the renames. Run it from the project root, then read the diff:

```bash
grep -rl --null --exclude-dir=node_modules \
  --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
  react-native-gifted-chat . \
| xargs -0 perl -pi -e '
  s/\bIGiftedChatContext\b/IChatContext/g;
  s/\bGiftedChatContext\b/ChatContext/g;
  s/\bGiftedChatProps\b/ChatProps/g;
  s/\bGiftedAvatarProps\b/ChatAvatarProps/g;
  s/\bGiftedAvatar\b/ChatAvatar/g;
  s/(?<!#)\bGiftedChat\b/Chat/g;
  s#(["\x27])react-native-gifted-chat\1#$1\@kesha-antonov/react-native-chat$1#g;
'
```

## What behaves differently

- **Avatars and names** show in group chats only. `isAvatarVisible` turns the avatars on everywhere
- **The composer** has an emoji button and a paperclip. Turn them off with `emojiKeyboard={false}` and `attachments={false}`
- **A long press** opens a menu and a swipe starts a reply. Turn them off with `defaultMessageActions={false}` and `reply={{ swipe: { isEnabled: false } }}`
- **`context.actionSheet()`** does nothing until you pass the `actionSheet` prop, because the library no longer bundles an action sheet
- **Messages with a `location`** get a built-in card. If you draw your own map in `renderCustomView`, add `renderMessageLocation={() => null}`
- **The list** is Legend List, not `FlatList`: `listProps` takes its props, and indexes count from the oldest message

The full list, with code for the action sheet, is in [docs/MIGRATION.md](https://github.com/kesha-antonov/react-native-chat/blob/main/docs/MIGRATION.md). For a real app migrated step by step, with screenshots, see [Migrating from Gifted Chat: what changes and what can break](https://kesha-antonov.com/articles/migrating-from-gifted-chat).
