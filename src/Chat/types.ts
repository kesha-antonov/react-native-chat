import React, { RefObject } from 'react'
import {
  TextInput,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native'
import { KeyboardProvider, KeyboardAvoidingViewProps } from 'react-native-keyboard-controller'

import { ActionsProps } from '../Actions'
import { AttachmentsProps } from '../attachments/types'
import { AvatarProps } from '../Avatar'
import { BubbleProps } from '../Bubble'
import { ActionSheetOptions } from '../ChatContext'
import { AttachmentAction } from '../components/AttachmentSheet'
import { MediaViewerPageProps } from '../components/mediaViewer/MediaViewerPage'
import { SelectionBarProps } from '../components/SelectionBar'
import { ComposerProps } from '../Composer'
import { EmojiKeyboardProps } from '../emoji/EmojiKeyboard'
import { ChatLabels } from '../i18n'
import { ChatIcons } from '../Icons'
import { InputToolbarProps } from '../InputToolbar'
import { MessageImageProps } from '../MessageImage'
import { AnimatedList, MessagesContainerProps } from '../MessagesContainer'
import { MessageTextProps } from '../MessageText'
import {
  AudioRecordingProps,
  MediaPlaybackProps,
  MediaTransferProps,
  IMessage,
  LeftRightStyle,
  MessageActionKey,
  MessageAudioProps,
  MessageFileProps,
  MessageLocationProps,
  MessageMenuItem,
  MessageVideoProps,
  User,
  VideoRecordingProps,
} from '../Models'
import { QuickRepliesProps } from '../QuickReplies'
import { ReactionsProps } from '../Reactions'
import { ReplyProps } from '../Reply'
import { SendProps } from '../Send'
import { SystemMessageProps } from '../SystemMessage'
import { ChatAppearance, ChatAppearanceName, PartialChatTheme } from '../Theme'
import { TimeProps } from '../Time'

/** Actions available to the host screen through `chatRef`. */
export interface ChatHandle {
  /** Close the emoji panel, clear selection and cancel editing, restoring the draft. */
  dismissInteractions?: () => void
  /**
   * Scrolls to a message, also one far up that is not measured yet, and with `isHighlighted` flashes
   * it the way a tapped quote does. `viewPosition` 0 puts it at the top, 1 at the bottom
   * (default 0.5).
   */
  scrollToMessage: (messageId: string | number, options?: { animated?: boolean, viewPosition?: number, isHighlighted?: boolean }) => void
}

export interface ChatProps<TMessage extends IMessage> extends Partial<Omit<MessagesContainerProps<TMessage>, 'messageReplyContainerStyle'>>,
  Pick<BubbleProps<TMessage>, 'fetchLinkPreview' | 'renderLinkPreview' | 'onPressLinkPreview' | 'onPressImage'> {
  /* Messages container ref */
  messagesContainerRef?: RefObject<AnimatedList | null>
  /**
   * Words to mark in every message's text, e.g. the query of a search in the chat
   * (case-insensitive, links included). Empty or undefined marks nothing.
   */
  highlightText?: string
  /** The marked words' style; yellow behind black text by default. */
  highlightTextStyle?: StyleProp<TextStyle>
  /** A handle for navigation and dismissing interactions; see `ChatHandle`. */
  chatRef?: React.Ref<ChatHandle | null>
  /* text input ref */
  textInputRef?: RefObject<React.ComponentRef<typeof TextInput> | null>
  /**
   * Show the sender's name on the first message of each run of incoming messages.
   * Default: on in group chats, off in one-to-one chats (see `isGroupChat`).
   */
  isUsernameVisible?: boolean
  /**
   * Show avatars beside incoming messages. Default: on in group chats, off in one-to-one
   * chats (see `isGroupChat`), and on whenever a custom `renderAvatar` is passed.
   */
  isAvatarVisible?: boolean
  /**
   * Whether this is a group chat, which turns on avatars and sender names. Default:
   * auto-detected - more than one other sender in `messages` means a group.
   */
  isGroupChat?: boolean
  /* Messages container style */
  messagesContainerStyle?: StyleProp<ViewStyle>
  /* Input text; default is undefined, but if specified, it will override Chat's internal state */
  text?: string
  initialText?: string
  /**
   * The user's draft changed: called as they type, with '' once it is sent. Editing a message
   * sets the draft aside (this is not called with the edited text) and brings it back after.
   * Save it with the chat and pass it back as `initialText` to restore it next time.
   */
  onDraftChange?: (draft: string) => void
  /* User sending the messages: { _id, name, avatar } */
  user?: User
  /*  Locale to localize the dates */
  locale?: string
  /**
   * Force right-to-left layout on or off. Defaults to auto-detecting from `locale` (Arabic,
   * Hebrew, Persian, Urdu, and a few others), and is on in an app that is right-to-left itself. Set this to override the guess - e.g. `true` for
   * an RTL language not in the auto-detected set, or `false` to keep LTR layout for one of them.
   */
  forceRTL?: boolean
  /* Force color scheme (light/dark); default is undefined (uses system color scheme) */
  colorScheme?: 'light' | 'dark'
  /**
   * The built-in look to start from: `'plain'` (default: a neutral background, solid accent
   * outgoing bubbles), `'wallpaper'` (the swirl wallpaper and gradient bubbles), `'mono'`,
   * `'soft'`, or your own `{ light, dark }` pair of themes (see `chatAppearances`). `theme` and
   * `darkTheme` are merged on top of it.
   */
  appearance?: ChatAppearanceName | ChatAppearance
  /* Override the light theme tokens (deep-merged over the appearance's) */
  theme?: PartialChatTheme
  /* Override the dark theme tokens (deep-merged over the appearance's) */
  darkTheme?: PartialChatTheme
  /* Override built-in icons (e.g. with lucide-react-native); drawn icons are used for any name not provided */
  icons?: ChatIcons
  /* Override UI strings; merged over the built-in translation for `locale`, then English */
  labels?: Partial<ChatLabels>
  /* Format to use for rendering times; default is 'LT' */
  timeFormat?: string
  /* Format to use for rendering dates; default is 'll' */
  dateFormat?: string
  /* Format to use for rendering relative times; Today - for now. See more: https://day.js.org/docs/en/plugin/calendar */
  dateFormatCalendar?: object
  /* Whether to render an avatar for the current user; default is false, only show avatars for other users */
  isUserAvatarVisible?: boolean
  /* When false, avatars will only be displayed when a consecutive message is from the same user on the same day; default is false */
  isAvatarVisibleForEveryMessage?: boolean
  /* Render the message avatar at the top of consecutive messages, rather than the bottom; default is false */
  isAvatarOnTop?: boolean
  /* Extra props to be passed to the <Image> component created by the default renderMessageImage */
  imageProps?: MessageImageProps<TMessage>
  /**
   * @deprecated Not read anywhere - the input toolbar has no height floor. Use
   * `textInputProps.style` to constrain the composer instead. Will be removed
   * in 5.0.0. See https://github.com/kesha-antonov/react-native-chat/issues/14
   */
  minInputToolbarHeight?: number
  /*  Extra props to be passed to the <TextInput>. See https://reactnative.dev/docs/textinput */
  textInputProps?: Partial<React.ComponentProps<typeof TextInput>>
  /* Force send button */
  isSendButtonAlwaysVisible?: boolean
  /* Keep the attachment button while there is text; by default it steps aside */
  isAttachButtonAlwaysVisible?: boolean
  /* Image style */
  imageStyle?: StyleProp<ViewStyle>
  /**
   * @deprecated Not read anywhere - `Composer` derives its minimum from its own
   * stylesheet and grows via `onContentSizeChange`. Use `textInputProps.style`
   * to constrain the composer instead. Will be removed in 5.0.0.
   * See https://github.com/kesha-antonov/react-native-chat/issues/14
   */
  minComposerHeight?: number
  /**
   * @deprecated Not read anywhere. Use `textInputProps.style` to constrain the
   * composer instead. Will be removed in 5.0.0.
   * See https://github.com/kesha-antonov/react-native-chat/issues/14
   */
  maxComposerHeight?: number
  actions?: AttachmentAction[]
  actionSheetOptionTintColor?: string
  quickReplyStyle?: StyleProp<ViewStyle>
  quickReplyTextStyle?: StyleProp<TextStyle>
  quickReplyContainerStyle?: StyleProp<ViewStyle>
  /* optional prop used to place customView below text, image and video views; default is false */
  isCustomViewBottom?: boolean
  timeTextStyle?: LeftRightStyle<TextStyle>
  /* Custom action sheet */
  actionSheet?: () => {
    showActionSheetWithOptions: (
      options: ActionSheetOptions,
      callback: (buttonIndex: number) => void | Promise<void>
    ) => void
  }
  /* Callback when a message avatar is tapped */
  onPressAvatar?: (user: User) => void
  /* Callback when a message avatar is tapped */
  onLongPressAvatar?: (user: User) => void
  /* Generate an id for new messages. Defaults to a simple random string generator */
  messageIdGenerator?: (message?: TMessage) => string
  /* Callback when sending a message */
  onSend?: (messages: TMessage[]) => void
  /*  Render a loading view when initializing */
  renderLoading?: () => React.ReactNode
  /**
   * The big greeting on the empty-chat card, sent as a message when tapped. `null` leaves it
   * out, keeping just the "No messages here yet..." card.
   * @default '👋'
   */
  emptyChatGreeting?: string | null
  /* Custom message avatar; set to null to not render any avatar for the message */
  renderAvatar?: null | ((props: AvatarProps<TMessage>) => React.ReactNode)
  /* Custom message bubble */
  renderBubble?: (props: BubbleProps<TMessage>) => React.ReactNode
  /* Custom system message */
  renderSystemMessage?: (props: SystemMessageProps<TMessage>) => React.ReactNode
  /* Callback when a message bubble is pressed; default is to do nothing */
  onPressMessage?: (context: unknown, message: TMessage) => void
  /* Callback when a message bubble is long-pressed; default is to show an ActionSheet with "Copy Text" (see example using showActionSheetWithOptions()) */
  onLongPressMessage?: (context: unknown, message: TMessage) => void
  /* Custom Username container */
  renderUsername?: (user: User) => React.ReactNode
  /* Reverses display order of messages; default is true */
  /* Custom message text */
  renderMessageText?: (messageText: MessageTextProps<TMessage>) => React.ReactNode
  /* Custom message image */
  renderMessageImage?: (props: MessageImageProps<TMessage>) => React.ReactNode
  /**
   * Draws a page of the built-in photo viewer in place of the zoomable photo: return
   * `<MediaViewerPage {...props} />` for the pages that stay as they are. Read when a page is
   * drawn, so memoize it.
   */
  renderMediaViewerPage?: (props: MediaViewerPageProps<TMessage>) => React.ReactNode
  /* Custom message video */
  renderMessageVideo?: (props: MessageVideoProps<TMessage>) => React.ReactNode
  /* Custom message audio */
  renderMessageAudio?: (props: MessageAudioProps<TMessage>) => React.ReactNode
  /* Custom message location */
  renderMessageLocation?: (props: MessageLocationProps<TMessage>) => React.ReactNode
  /** Custom file bubble for `IMessage.file` (a document cell by default). */
  renderMessageFile?: (props: MessageFileProps<TMessage>) => React.ReactNode
  /* Custom view inside the bubble */
  renderCustomView?: (props: BubbleProps<TMessage>) => React.ReactNode
  /* Custom time inside a message */
  renderTime?: (props: TimeProps<TMessage>) => React.ReactNode
  /* Custom component to render below the MessagesContainer */
  renderChatFooter?: () => React.ReactNode
  /* Custom message composer container. Can be a component, element, render function, or null */
  /** The composer's space for the home indicator, when the host knows it better (see `InputToolbar`). */
  bottomInset?: number
  renderInputToolbar?: React.ComponentType<InputToolbarProps<TMessage>> | React.ReactElement | ((props: InputToolbarProps<TMessage>) => React.ReactNode) | null
  /*  Custom text input message composer */
  renderComposer?: (props: ComposerProps) => React.ReactNode
  /* Custom action button on the left of the message composer */
  renderActions?: (props: ActionsProps) => React.ReactNode
  /* Custom send button; you can pass children to the original Send component quite easily, for example to use a custom icon (example) */
  renderSend?: (props: SendProps<TMessage>) => React.ReactNode
  /* Custom second line of actions below the message composer */
  renderAccessory?: (props: InputToolbarProps<TMessage>) => React.ReactNode
  /* Callback when the Action button is pressed (if set, the default actionSheet will not be used) */
  onPressActionButton?: () => void
  /* Extra props to be passed to the MessageText component */
  messageTextProps?: Partial<MessageTextProps<TMessage>>
  renderQuickReplies?: (
    quickReplies: QuickRepliesProps<TMessage>
  ) => React.ReactNode
  renderQuickReplySend?: () => React.ReactNode
  keyboardProviderProps?: React.ComponentProps<typeof KeyboardProvider>
  /**
   * Render the built-in `KeyboardProvider` wrapper.
   * Turn this off when your app already mounts its own `KeyboardProvider`
   * (e.g. once at the root), or when the default `statusBarTranslucent` /
   * `navigationBarTranslucent` edge-to-edge behavior causes layout shift,
   * flicker on mount, or a header/content jump on Android/Expo.
   * Default is `true`.
   */
  enableKeyboardProvider?: boolean
  /**
   * @deprecated Chat no longer uses a `KeyboardAvoidingView`: the composer rides up with the
   * keyboard and the list lifts its own content. Only `keyboardVerticalOffset` is read, as where
   * the chat starts on screen (measured by default); the other props are ignored.
   */
  keyboardAvoidingViewProps?: KeyboardAvoidingViewProps
  /**
   * Render the `GestureHandlerRootView` Chat mounts around itself. Unlike
   * `KeyboardProvider`, an existing `GestureHandlerRootView` can't be detected from
   * here - `react-native-gesture-handler` doesn't expose that publicly - so turn
   * this off yourself when your app (or a library it uses, e.g. a bottom sheet)
   * already mounts one at the root. Nesting a second one is not just redundant: it
   * changes the native view hierarchy around the composer, which has been observed
   * to make a rare Fabric/Yoga layout assertion on iOS more likely (#17). Default is
   * `true`.
   */
  enableGestureHandlerRootView?: boolean
  /** Enable animated day label that appears on scroll; default is true */
  isDayAnimationEnabled?: boolean

  /** Reply functionality configuration */
  reply?: ReplyProps<TMessage>
  /** Emoji reactions configuration */
  reactions?: ReactionsProps<TMessage>
  /**
   * Long-press context menu actions. An array replaces the built-in actions. A function gets
   * the message and the built-in actions for it, and returns what to show - so you can add to,
   * filter or reorder them:
   *
   * ```tsx
   * messageActions={(message, defaults) => [...defaults.filter(a => a.key !== 'copy'), myAction]}
   * ```
   */
  messageActions?: MessageMenuItem[] | ((message: TMessage, defaults: MessageMenuItem[]) => MessageMenuItem[])
  /**
   * The built-in long-press actions, in this order: Reply, Copy, Forward, Pin / Unpin,
   * Edit, Select, Delete. Each shows only when it can work (Copy needs text and a clipboard peer;
   * Edit needs your own text message and `onEditMessage`; Forward, Pin and Delete need their
   * callbacks; Select needs something to do with a selection - a clipboard, Forward or Delete).
   * `true` (default) offers them all; an array picks and orders them; `false` turns them off.
   * They are also off when `onLongPressMessage` is set and `messageActions` is not, so an app
   * that already handles long-press keeps doing so.
   */
  defaultMessageActions?: boolean | MessageActionKey[]
  /**
   * Turns on the "Edit" action for your own text messages. Edit puts the text into the
   * composer under an "Editing" banner; sending calls this with the message and the new text
   * instead of `onSend`. Return `false` to keep the editor open with the text as typed, when the
   * edit could not be saved; an empty text is not sent at all.
   */
  onEditMessage?: (message: TMessage, text: string) => void | false
  /** Turns on the "Delete" action. */
  onDeleteMessage?: (message: TMessage) => void
  /**
   * Turns on "Retry" for your own messages that failed to send (`isFailed`): it comes first in
   * their menu, above Delete, whatever `defaultMessageActions` lists.
   */
  onRetryMessage?: (message: TMessage) => void
  /** Turns on the "Forward" action. */
  onForwardMessage?: (message: TMessage) => void
  /**
   * Forwards the messages checked in selection mode, oldest first. Without it the selection
   * bar's Forward calls `onForwardMessage` once per message.
   */
  onForwardMessages?: (messages: TMessage[]) => void
  /**
   * Deletes the messages checked in selection mode, oldest first. Without it the selection
   * bar's Delete calls `onDeleteMessage` once per message.
   */
  onDeleteMessages?: (messages: TMessage[]) => void
  /**
   * Called whenever the selection changes in multi-select mode (entered from the
   * menu's "Select"), with the checked messages in the order they were checked - an empty array
   * once it ends.
   */
  onSelectionChange?: (messages: TMessage[]) => void
  /**
   * The bar that replaces the composer while messages are selected (count, Copy, Forward,
   * Delete). Return your own, or `null` to keep the composer and drive the selection from your
   * header through `onSelectionChange`.
   */
  renderSelectionBar?: ((props: SelectionBarProps & { messages: TMessage[] }) => React.ReactNode) | null
  /**
   * Turns on the "Pin" action; it reads "Unpin" on a message with `isPinned`. Called with the
   * message either way - flip its `isPinned` to toggle.
   */
  onPinMessage?: (message: TMessage) => void
  /**
   * Controls whether message bubbles attach the tap / long-press gestures that
   * `reactions` and `messageActions` rely on. Pass `false` (or a predicate
   * returning `false`) for messages rendering natively interactive content -
   * a video player with its own controls, a map, a WebView - whose touches
   * must not compete with the bubble.
   * Note: with gestures off, those messages can no longer open the reaction
   * picker or the context menu.
   * @default true
   */
  isMessageGestureEnabled?: boolean | ((message: TMessage) => boolean)
  /**
   * Called when the composer's emoji button is pressed, instead of opening the built-in emoji
   * keyboard. Passing it shows the button even with `emojiKeyboard={false}`.
   */
  onPressEmoji?: () => void
  /**
   * The built-in emoji keyboard: the emoji button opens it in the
   * system keyboard's place, and a tap inserts at the caret - whether or not you control `text`.
   * On by default; `false` hides the emoji button. An object configures it:
   * `{ columns, categories, recents, isSearchEnabled, renderEmojiKeyboard }`.
   */
  emojiKeyboard?: boolean | EmojiKeyboardProps
  /**
   * The built-in attachment menu behind the composer's paperclip:
   * a photo grid with numbered selection, a caption and "Send N", plus File and Location tabs.
   * Each tab shows only when its optional peer is installed; picks become `IMessage`s sent
   * through `onSend`. On by default; `false` hides the paperclip. `actions`,
   * `onPressActionButton` and `renderActions` take precedence. An object configures it:
   * `{ tabs, onPick, renderAttachmentMenu }`.
   */
  attachments?: boolean | AttachmentsProps<TMessage>
  /**
   * Whether the composer accepts multiple lines. `true` (default) keeps the
   * return key inserting a newline; `false` turns it into Send.
   */
  isMultiline?: boolean
  /**
   * Hold-to-record voice notes. On by default when the optional `expo-audio` is
   * installed; `false` turns them off, an object configures them (`minDurationMs`, ...).
   */
  audioRecording?: boolean | AudioRecordingProps
  onRecordingTakeChange?: (inProgress: boolean) => void
  /**
   * Round video notes, recorded in the chat. On by default when `react-native-vision-camera`
   * is installed (the mic button then toggles to the camera with a tap);
   * `false` turns them off. `{ isEnabled: true }` additionally falls back to the system camera
   * (`expo-image-picker`) when vision-camera is missing.
   */
  videoRecording?: boolean | VideoRecordingProps
  /** Playback speed and auto-play-next for voice and round video notes */
  mediaPlayback?: MediaPlaybackProps
  /**
   * Handlers for the media buttons: the download arrow of a message with
   * `isDownloadRequired` and the cancel ✕ of one with `transfer`.
   */
  mediaTransfer?: MediaTransferProps
  /**
   * The history is loading: a spinner in a service-colored circle, centred over the
   * empty list. Messages already passed stay visible under it.
   */
  isLoading?: boolean
  /**
   * The chat background. By default Chat draws a swirl gradient wallpaper from
   * `theme.wallpaper` (turning one step per message you send). Return your own element to
   * replace it - an image, a gradient, `ChatWallpaper` with other props - or pass `null` for
   * the plain `theme.colors.background`.
   */
  renderWallpaper?: (() => React.ReactNode) | null
}
