---
title: "Migrating from Gifted Chat"
sidebar_label: "Migration"
sidebar_position: 4
description: "A drop-in replacement: the same IMessage, the same props, a few renamed exports, and a codemod that does it in one command."
keywords: ["migrate gifted chat", "gifted chat codemod"]
---

**The API, props, and `IMessage` model are unchanged** - migrating is a package swap plus renaming the `GiftedChat*` identifiers. Full guide with a codemod: **[docs/MIGRATION.md](https://github.com/kesha-antonov/react-native-chat/blob/main/docs/MIGRATION.md)**.

<details>
<summary><strong>What to rename</strong></summary>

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

</details>
