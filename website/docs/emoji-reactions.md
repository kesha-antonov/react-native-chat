---
title: "Emoji reactions"
sidebar_label: "Emoji reactions"
sidebar_position: 11
description: "Long-press a message to open a quick emoji picker; reactions render as pills in the bubble and toggle on tap. Wiring up the toggle and the prop list."
head_title: "Emoji Reactions in React Native Chat"
keywords: ["chat reactions react native", "react native emoji reactions"]
---

Long-press a message to open a quick emoji picker; selected reactions render as pills in the bubble and toggle on tap. The bar's chevron opens the built-in full emoji grid (search, tabs, recents) in place; both ship in the core with no extra dependencies, and `renderExpandedPicker` / `renderReactionPicker` replace them.

<p align="center">
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/reactions-picker.png" alt="Long-press menu with the quick reactions bar" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/reactions-pills.png" alt="A reaction pill under the message" />
  &nbsp;&nbsp;
  <img width="200" height="435" src="https://raw.githubusercontent.com/kesha-antonov/react-native-chat/main/media/reactions-emoji-browser.png" alt="The expanded reactions grid with search and tabs" />
</p>

<details>
<summary><strong>Wiring up the toggle, and the full prop list</strong></summary>

If your server only sends a sample of the people who reacted, pass the total in `count`. Include the current user's id in `userIds` when they reacted so their pill stays selected. The pills show counts instead of avatars when any sample is incomplete. Without `count`, the list of ids is the full set.

Store reactions on each message as a `reactions` array and pass `reactions.onReactionPress` - that alone turns reactions on. `Chat.toggleReaction(messages, messageId, emoji, userId)` is the reducer, so the handler is one line. Reaction state is owned by you, so it works with any backend:

```tsx
interface IChatMessage extends IMessage {
  reactions?: MessageReaction[] // { emoji: string, userIds: (string | number)[], count?: number }[]
}

const CURRENT_USER_ID = 1

const handleReactionPress = useCallback((message: IChatMessage, emoji: string) => {
  setMessages(prev => Chat.toggleReaction(prev, message._id, emoji, CURRENT_USER_ID))
}, [])

<Chat
  messages={messages}
  onSend={onSend}
  user={{ _id: CURRENT_USER_ID }}
  reactions={{
    onReactionPress: handleReactionPress,
    // Optional: provide a richer picker (e.g. a full emoji browser).
    // See example/components/chat-examples/ReactionsExample.tsx
    // renderReactionPicker: props => <MyEmojiPicker {...props} />,
  }}
/>
```

`Chat.toggleReaction` (also exported as `toggleReaction`) returns a new array and leaves other messages untouched. A user can leave up to three different reactions on a message by default, as in Telegram - a fourth replaces their oldest; pass `{ maxPerUser: 1 }` as a fifth argument for one reaction each, or any other limit (`Infinity` for none).

For a prototype, `useChatMessages({ initialMessages, user })` keeps the messages in local state and returns `chatProps` wired to sending, reactions, editing and deleting: `<Chat {...chatProps} />`.

## Reactions Props (Grouped) {#reactionspropsgrouped}

- **`isEnabled`** _(Bool)_ - Enable emoji reactions; default is on whenever `onReactionPress` is passed
- **`emojis`** _(String[])_ - Emojis shown in the quick picker (default `['👍', '❤️', '😂', '😮', '😢', '👎']`)
- **`onReactionPress`** _(Function)_ - `(message, emoji) => void` called when an emoji is selected or a pill is tapped. Apply it with `Chat.toggleReaction`
- **`getUser`** _(Function)_ - `(userId) => User | undefined`, who reacted. As in Telegram, a pill shows up to three reactors' avatars instead of a count in a one-to-one chat, and in a group while the message has three reactions or fewer, when every reactor is known. Defaults to the senders of the loaded messages (and you)
- **`renderReactions`** _(Function)_ - Override the reactions-display component rendered below the bubble
- **`renderReactionPicker`** _(Function)_ - Override the picker shown on long-press (use for a full emoji browser). It receives [`ReactionPickerProps`](https://github.com/kesha-antonov/react-native-chat/blob/main/src/Reactions/types.ts): `visible`, `message`, `emojis`, `onSelect`, `onDismiss`, `position`, the bubble's on-screen box (`pageX`, `pageY`, `bubbleWidth`, `bubbleHeight`), the two picker styles and:
  - **`reactionTarget`** _(`{ x, y }`, optional)_ - Where the picked reaction's pill is, relative to the bubble's box, once the pick has been applied and the pill drawn. Pass it on to `ContextMenu` so the pick flies to its own pill
  - **`messagePreview`** _(ReactNode, optional)_ - A copy of the pressed bubble to draw lifted above your backdrop at the bubble's box. While it is mounted the original bubble is hidden, so the message seems to rise out of the list; if you never render it, the original simply stays put. The easiest way to get the built-in look is to render the exported `ContextMenu` with `items={[]}` (see [Message actions](./guides.md#messageactionslongpresscontextmenu) for its props)
- **`renderExpandedPicker`** _(Function(`{ onSelect }`) | null, optional)_ - The expand button. The reactions bar (in the quick picker and above the context menu) ends in a chevron that grows the bar in place into a panel holding what this returns. Defaults to the built-in emoji grid (8 columns, search, tabs, recents); pass your own, or `null` to drop the button. Call `onSelect(emoji)` with the pick; the overlay closes and `onReactionPress` is called. Also passed to a custom `renderReactionPicker`
- **`formatReactionCount`** _(Function, optional)_ - Format the number on a reaction pill, or return `null` to hide it. For example, `count => count === 1 ? null : String(count)`. Screen readers still announce the full total. Pills showing avatars skip the formatter.
- **`renderReactionIcon`** _(Function(`{ emoji, place, size, color, isChosen }`), optional)_ - Draws a reaction as an icon instead of its emoji text, everywhere a reaction shows: the pills on a message (`place: 'pill'`), the reactions bar of the long-press overlay (`'picker'`) and the pick flying from the bar to the message (`'flight'`). `emoji` is the reaction's key, `size` the emoji's font size there (16 in a pill, 26 in the bar), `color` the text color there, and `isChosen` is true for the current user's own reaction. Return `null` to keep the text for a key. With it, `emojis` and `MessageReaction.emoji` can hold keys of your own (`'like'`, `'question'`) drawn with your icon set; the built-in emoji grid behind the chevron still shows emoji, so pair it with `renderExpandedPicker: null` when only your keys are allowed. Also passed to a custom `renderReactions` and `renderReactionPicker`, and `ReactionIcon` is exported for drawing a reaction the same way in your own components:

  ```tsx
  import ThumbsUp from 'lucide-react-native/icons/thumbs-up'
  import Heart from 'lucide-react-native/icons/heart'

  const ICONS = { like: ThumbsUp, love: Heart }

  <Chat
    reactions={{
      onReactionPress,
      emojis: ['like', 'love'],
      renderExpandedPicker: null,
      renderReactionIcon: ({ emoji, size, color, isChosen }) => {
        const Icon = ICONS[emoji as keyof typeof ICONS]
        return Icon ? <Icon size={size} color={color} fill={isChosen ? color : 'none'} /> : null
      },
    }}
  />
  ```

  See `example/components/chat-examples/ReactionIconsExample.tsx`
- **`containerStyle`**, **`reactionStyle`**, **`reactionActiveStyle`**, **`reactionTextStyle`**, **`reactionCountStyle`** - Styles for the reaction pills
- **`pickerContainerStyle`**, **`pickerEmojiStyle`** - Styles for the quick picker

</details>
