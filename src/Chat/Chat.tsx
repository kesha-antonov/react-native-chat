import React, {
  createRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  RefObject,
} from 'react'
import { LayoutChangeEvent, TextInput, View } from 'react-native'
import { useWindowDimensions } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChatContext } from '../ChatContext'
import { createComposerPanelsStore } from '../components/composerPanels'
import { CustomRenderer } from '../components/CustomRenderer'
import { KeyboardLifted, KeyboardLiftContext, KeyboardLiftProbe, useKeyboardLift } from '../components/keyboardLift'
import { MediaViewerProps } from '../components/mediaViewer/MediaViewer'
import { MediaViewerHost } from '../components/mediaViewer/MediaViewerHost'
import { TextHighlightContext } from '../components/textHighlight'
import { TEST_ID } from '../Constant'
import { AnimatedList } from '../MessagesContainer'
import { scrollToMessageKey } from '../MessagesContainer/scrollToMessageKey'
import { IMessage, User } from '../Models'
import { createMessagesSanitizer } from '../sanitizeMessage'
import stylesCommon from '../styles'
import { getMessageRowKey } from '../utils'
import { ChatBackground } from './ChatBackground'
import { ChatMessageList } from './ChatMessageList'
import { ChatProviders } from './ChatProviders'
import { ChatSelectionBar } from './ChatSelectionBar'
import styles from './styles'
import { ChatProps } from './types'
import { useChatContextValue } from './useChatContextValue'
import { useChatMedia } from './useChatMedia'
import { useChatSelection } from './useChatSelection'
import { useComposerHandlers } from './useComposerHandlers'
import { useComposerState } from './useComposerState'
import { useInitialLayout } from './useInitialLayout'
import { useMessageActions } from './useMessageActions'
import { useMessageNavigation } from './useMessageNavigation'
import { useOptionalPeerHints } from './useOptionalPeerHints'
import { useIsGroupChat, useResolvedReactions } from './useResolvedReactions'

const EMPTY_MESSAGES: never[] = []

export function Chat<TMessage extends IMessage = IMessage> (
  props: ChatProps<TMessage>
) {
  const {
    messages: rawMessages,
    initialText = '',
    user = {},
    renderLoading,
    renderSelectionBar,
    isInverted = true,
    reply,
    reactions,
    isGroupChat: isGroupChatProp,
    isAvatarVisible: isAvatarVisibleProp,
    isUsernameVisible: isUsernameVisibleProp,
    renderAvatar,
    renderWallpaper,
  } = props

  // Messages come from other people: one with a field of the wrong type must not take the chat
  // down. Well-formed messages, and the array when all are, keep their identity.
  const [sanitizeMessages] = useState(() => createMessagesSanitizer<TMessage>())
  const messages = useMemo(() => sanitizeMessages(rawMessages ?? EMPTY_MESSAGES as TMessage[]), [sanitizeMessages, rawMessages])

  const { mediaController, mediaTransferController, mediaGallery, messagesRef } = useChatMedia({
    messages,
    isInverted,
    mediaPlayback: props.mediaPlayback,
    mediaTransfer: props.mediaTransfer,
  })

  const { resolvedTheme, resolvedLabels, contextValues } = useChatContextValue(props)

  const messagesContainerRef = useMemo(
    () => props.messagesContainerRef || createRef<AnimatedList>(),
    [props.messagesContainerRef]
  )

  // Typed as a ref so the compiler knows reading `.current` in a callback is not a render input.
  const textInputRef = useMemo(
    () => props.textInputRef || createRef<React.ComponentRef<typeof TextInput>>(),
    [props.textInputRef]
  ) as RefObject<React.ComponentRef<typeof TextInput>>

  const [composerPanels] = useState(createComposerPanelsStore)
  const { selectionStore, isSelecting } = useChatSelection({
    messages,
    messagesRef,
    onSelectionChange: props.onSelectionChange,
  })

  const composer = useComposerState(props, textInputRef)
  const { textStore, editStore, isReplyEnabled, startReply, handleSwipeToReply, startEdit, stopEdit } = composer

  const { highlightStore, getSenderName, scrollToMessage, jumpToQuotedMessage, pageDownReturn } = useMessageNavigation({
    messagesRef,
    messagesContainerRef,
    mediaController,
  })

  useImperativeHandle(props.chatRef, () => ({
    dismissInteractions: () => {
      composerPanels.close()
      selectionStore.clear()
      stopEdit()
    },
    scrollToMessage: (messageId, options) => {
      const message = messagesRef.current.find(message => message._id === messageId)
      scrollToMessageKey(messagesContainerRef.current, {
        key: message ? getMessageRowKey(message) : String(messageId),
        animated: options?.animated ?? true,
        viewPosition: options?.viewPosition ?? 0.5,
      })
      if (options?.isHighlighted)
        highlightStore.highlight(messageId)
    },
  }), [messagesContainerRef, messagesRef, highlightStore, composerPanels, selectionStore, stopEdit])

  // Rebuilt on the way down to the list, so it has to keep its identity across renders that
  // change nothing: it is passed through `MessagesContainer` into every row, and `Item`'s memo
  // compares it by reference, so a fresh object here re-renders every mounted row whenever the
  // parent re-renders. See rowRenderChurn.test.tsx.
  const isSwipeEnabled = isReplyEnabled && (reply?.swipe?.isEnabled ?? true)
  const replyForList = useMemo(() => ({
    ...reply,
    onPress: reply?.onPress ?? jumpToQuotedMessage,
    swipe: { ...reply?.swipe, isEnabled: isSwipeEnabled, onSwipe: handleSwipeToReply },
  }), [reply, handleSwipeToReply, isSwipeEnabled, jumpToQuotedMessage])

  const userId = (user as Partial<User> | undefined)?._id
  const isGroupChat = useIsGroupChat(messages, userId, isGroupChatProp)
  const isAvatarVisible = isAvatarVisibleProp ?? (renderAvatar ? true : isGroupChat)
  const isUsernameVisible = isUsernameVisibleProp ?? isGroupChat
  const resolvedReactions = useResolvedReactions({ reactions, messages, isInverted, user, isGroupChat })

  const {
    resolvedMessageActions,
    actionCallbacksRef,
    hasClipboard,
    copySelection,
    forwardSelection,
    deleteSelection,
  } = useMessageActions({
    props,
    userId,
    resolvedLabels,
    isReplyEnabled,
    startReply,
    startEdit,
    stopEdit,
    editStore,
    composerPanels,
    selectionStore,
  })

  const { inputToolbarFragment, sendGreeting } = useComposerHandlers({
    ...composer,
    props,
    textInputRef,
    messagesContainerRef,
    actionCallbacksRef,
  })

  // The wallpaper and the composer paint with the chat's first frame; the message list, by far the
  // heaviest part, mounts in the frame after, so opening a chat never shows an empty screen while
  // its messages are built.
  const [isListMounted, setIsListMounted] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsListMounted(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  useOptionalPeerHints(props.audioRecording, props.videoRecording)

  const { isReady, keyboardOffsetRef, keyboardVerticalOffset, onInitialLayoutViewLayout } = useInitialLayout({
    initialText,
    textStore,
    getTextFromProp: composer.getTextFromProp,
  })

  const isSelectionBarShown = isSelecting && renderSelectionBar !== null

  // The keyboard reaches the chat less the space under it and the home indicator's inset, which
  // the composer keeps as padding (see `keyboardLift`).
  const insets = useSafeAreaInsets()
  const { height: screenHeight } = useWindowDimensions()
  const [chatHeight, setChatHeight] = useState(0)
  const onWrapperLayout = (event: LayoutChangeEvent) => {
    setChatHeight(event.nativeEvent.layout.height)
    onInitialLayoutViewLayout(event)
  }
  // Where the chat starts in the window: measured, unless the app says (the old
  // `keyboardAvoidingViewProps.keyboardVerticalOffset`).
  const chatTop = props.keyboardAvoidingViewProps?.keyboardVerticalOffset ?? keyboardVerticalOffset
  const spaceBelow = chatHeight > 0 ? Math.max(0, screenHeight - chatTop - chatHeight) : 0
  const keyboardLift = useKeyboardLift(spaceBelow + (props.bottomInset ?? insets.bottom))

  const highlightText = props.highlightText
  const highlightTextStyle = props.highlightTextStyle
  const textHighlight = useMemo(
    () => (highlightText?.trim() ? { text: highlightText, style: highlightTextStyle } : null),
    [highlightText, highlightTextStyle]
  )

  return (
    <ChatContext.Provider value={contextValues}>
      <TextHighlightContext.Provider value={textHighlight}>
        <View
          testID={TEST_ID.WRAPPER}
          ref={keyboardOffsetRef}
          style={[stylesCommon.fill, styles.contentContainer, { backgroundColor: resolvedTheme.colors.background }]}
          onLayout={onWrapperLayout}
        >
          <ChatBackground
            messages={messages}
            userId={userId}
            isInverted={isInverted}
            theme={resolvedTheme}
            renderWallpaper={renderWallpaper}
          />
          <KeyboardLiftContext.Provider value={keyboardLift}>
            {/*
            collapsable={false}: `opacity` is the only paint prop this view ever
            carries, and it's conditional on `isReady` - a plain `{flex:1}` view is
            eligible for Fabric's shadow-node flattening, but one with `opacity`
            isn't, so every mount flips this view's flattening eligibility exactly
            once, right after `isReady` turns true. That flip restructures the
            Yoga tree directly above the composer on the same mount cycle a
            remounted `Chat` first accepts a keystroke, matching the crash in #17
            (`YGNodeGetOwner(childYogaNode) == &yogaNode_`). Pinning collapsable
            keeps this node's shadow-tree identity stable across the flip.
          */}
            <View
              testID={TEST_ID.CONTENT}
              collapsable={false}
              style={[stylesCommon.fill, !isReady && styles.hidden]}
            >
              <ChatProviders
                mediaController={mediaController}
                mediaTransferController={mediaTransferController}
                highlightStore={highlightStore}
                selectionStore={selectionStore}
                composerPanels={composerPanels}
                mediaGallery={mediaGallery}
              >
                <ChatMessageList<TMessage>
                  isMounted={isListMounted}
                  chatProps={props}
                  messages={messages}
                  isInverted={isInverted}
                  messagesContainerRef={messagesContainerRef}
                  replyForList={replyForList}
                  pageDownReturn={pageDownReturn}
                  getSenderName={getSenderName}
                  scrollToMessage={scrollToMessage}
                  resolvedMessageActions={resolvedMessageActions}
                  resolvedReactions={resolvedReactions}
                  isAvatarVisible={isAvatarVisible}
                  isUsernameVisible={isUsernameVisible}
                  sendGreeting={sendGreeting}
                />
                <KeyboardLifted viewRef={keyboardLift.composerRef}>
                  {isSelectionBarShown && (
                    <ChatSelectionBar<TMessage>
                      store={selectionStore}
                      messages={messages}
                      canCopy={hasClipboard}
                      onCopy={copySelection}
                      onForward={forwardSelection}
                      onDelete={deleteSelection}
                      renderSelectionBar={renderSelectionBar}
                    />
                  )}
                  {/*
                The selection bar takes the composer's place, but the composer stays
                mounted under it, out of layout: leaving selection used to rebuild the
                whole composer (its recorder, panels and animations) from scratch.
                collapsable={false} keeps this view's native node stable while its
                `display` flips (see the note on TEST_ID.CONTENT above).
              */}
                  <View collapsable={false} style={isSelectionBarShown ? styles.composerAway : undefined}>
                    {inputToolbarFragment}
                  </View>
                </KeyboardLifted>
                <KeyboardLiftProbe viewRef={keyboardLift.probe.ref} place={keyboardLift.probe.place} />
                <MediaViewerHost
                  gallery={mediaGallery}
                  renderPage={props.renderMediaViewerPage as MediaViewerProps['renderPage']}
                />
              </ChatProviders>
            </View>
            {!isReady && <CustomRenderer render={renderLoading} props={{}} />}
          </KeyboardLiftContext.Provider>
        </View>
      </TextHighlightContext.Provider>
    </ChatContext.Provider>
  )
}
