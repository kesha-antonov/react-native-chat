import React, { RefObject, useCallback, useEffect, useInsertionEffect, useMemo, useRef } from 'react'
import { TextInput, TextInputChangeEvent } from 'react-native'
import { AnimatedList } from '../MessagesContainer'
import { IMessage, ReplyMessage } from '../Models'
import { Store } from '../store'
import { ComposerHost } from './ComposerHost'
import { FieldText } from './fieldText'
import { ChatProps } from './types'

// "random" function from here: https://stackoverflow.com/a/8084248/3452513
// we do not use uuid since it would add extra native dependency (https://www.npmjs.com/package/react-native-get-random-values)
// lib's user can decide which algorithm to use and pass it as a prop
const defaultMessageIdGenerator = () => (Math.random() + 1).toString(36).substring(7)

// The input's ref may be the app's (a prop), so the compiler cannot tell a `.current` read inside
// a callback from a render input; reading it out here keeps the callback's memoization.
const clearInput = (ref: RefObject<React.ComponentRef<typeof TextInput> | null>) => ref.current?.clear()
const setCaret = (ref: RefObject<React.ComponentRef<typeof TextInput> | null>, at: number) =>
  ref.current?.setSelection?.(at, at)

/** How long the list waits for a sent message to appear in `messages` before it scrolls without it. */
const SENT_MESSAGE_WAIT_MS = 200

const hasMedia = (message: Partial<IMessage>) =>
  !!(message.audio || message.video || message.image || message.file || message.location)

/**
 * Whether a message is the text of the composer, which may have gone on, or gone out, since it was
 * rendered. One the app has made itself, a photo or a kind of its own with no text, goes out as it is.
 */
const isComposerText = (message: Partial<IMessage> | undefined): message is Partial<IMessage> & { text: string } =>
  typeof message?.text === 'string' && !hasMedia(message) && (message.text !== '' || Object.keys(message).length === 1)

/**
 * What the composer does: typing, sending (or saving an edit), and the composer element itself,
 * built from the chat's props and the state `useComposerState` holds.
 */
export function useComposerHandlers<TMessage extends IMessage> ({
  props,
  textInputRef,
  messagesContainerRef,
  actionCallbacksRef,
  textStore,
  fieldText,
  replyStore,
  editStore,
  getReplyMessage,
  getTextFromProp,
  clearReply,
  notifyDraft,
  stopEdit,
  changeTextRef,
}: {
  props: ChatProps<TMessage>
  textInputRef: RefObject<React.ComponentRef<typeof TextInput>>
  messagesContainerRef: RefObject<AnimatedList | null>
  actionCallbacksRef: RefObject<Pick<ChatProps<TMessage>, 'onEditMessage'>>
  textStore: Store<string>
  fieldText: FieldText
  replyStore: Store<ReplyMessage | null>
  editStore: Store<TMessage | null>
  getReplyMessage: () => ReplyMessage | null
  getTextFromProp: (fallback: string) => string
  clearReply: () => void
  notifyDraft: (draft: string) => void
  stopEdit: () => void
  changeTextRef: RefObject<(text: string) => void>
}) {
  const {
    messages: shownMessages,
    messageIdGenerator = defaultMessageIdGenerator,
    user = {},
    onSend,
    textInputProps,
    renderInputToolbar,
    reply,
    listProps,
  } = props

  const replyMessageProp = reply?.message
  const renderReplyPreview = reply?.renderPreview
  const replyPreviewContainerStyle = reply?.previewStyle?.containerStyle
  const replyPreviewTextStyle = reply?.previewStyle?.textStyle

  // A list at its newest message goes along to the next one by itself, unless the app has replaced
  // what it follows. A second scroll to the same place took over from the list's own, which knows
  // about rows that come meanwhile: with the next message the rows stepped back, then went on.
  const isFollowReplaced = listProps?.maintainScrollAtEnd !== undefined
  const scrollToSent = useCallback(() => {
    const list = messagesContainerRef.current
    if (isFollowReplaced || !list?.getState?.().isFollowingEnd)
      void list?.scrollToEnd({ animated: true })
  }, [messagesContainerRef, isFollowReplaced])

  // A sent message is scrolled to once it is in the list. An app that stores it first shows it a
  // moment later, and a scroll already under way would stop and start over when it came: the list
  // corrects its offset for the new row, which ends the platform's animation.
  const scrollAfterSendTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => {
    clearTimeout(scrollAfterSendTimeout.current)
  }, [])
  useEffect(() => {
    if (scrollAfterSendTimeout.current === undefined)
      return
    clearTimeout(scrollAfterSendTimeout.current)
    scrollAfterSendTimeout.current = undefined
    scrollToSent()
  }, [shownMessages, scrollToSent])

  // The greeting goes out like any typed message; `_onSend` is defined further down.
  const sendRef = useRef<(messages: TMessage[]) => void>(() => {})
  const sendGreeting = useCallback((greeting: string) => {
    sendRef.current([{ text: greeting } as TMessage])
  }, [])

  const notifyInputTextReset = useCallback(() => {
    props.textInputProps?.onChangeText?.('')
  }, [props.textInputProps])

  const resetInputToolbar = useCallback(() => {
    clearInput(textInputRef)
    fieldText.replace('')

    notifyInputTextReset()

    textStore.set(getTextFromProp(''))
    notifyDraft('')
  }, [
    fieldText,
    textStore,
    getTextFromProp,
    textInputRef,
    notifyInputTextReset,
    notifyDraft,
  ])

  const _onSend = useCallback(
    (messages: TMessage[] = [], shouldResetInputToolbar = false) => {
      if (!Array.isArray(messages))
        messages = [messages]
      const [first] = messages
      if (shouldResetInputToolbar && messages.length === 1 && isComposerText(first)) {
        const text = fieldText.complete(first.text)
        if (text === null)
          return
        messages = [{ ...first, text }]
      }

      // In edit mode the composer saves the edited text instead of posting a message. A voice note
      // or an attachment is no edit: it is posted as usual, and the edit stays open.
      const editingMessage = editStore.get()
      if (editingMessage && !messages.some(hasMedia)) {
        const [edit] = messages
        if (
          messages.length !== 1 ||
          typeof edit?.text !== 'string' ||
          !edit.text.trim() ||
          edit.quickReplies
        )
          return

        const { onEditMessage } = actionCallbacksRef.current
        if (onEditMessage && onEditMessage(editingMessage, edit.text) !== false && editStore.get() === editingMessage)
          stopEdit()
        return
      }

      const replyMessage = getReplyMessage()
      const newMessages: TMessage[] = messages.map(message => {
        return {
          ...message,
          user: user!,
          createdAt: new Date(),
          _id: messageIdGenerator?.(),
          // Attach reply message if exists
          ...(replyMessage ? { replyMessage } : {}),
        }
      })

      // The field holds the edit's text while one is open.
      if (shouldResetInputToolbar === true && !editingMessage)
        resetInputToolbar()

      // Clear reply after sending
      clearReply()

      clearTimeout(scrollAfterSendTimeout.current)
      scrollAfterSendTimeout.current = setTimeout(() => {
        scrollAfterSendTimeout.current = undefined
        scrollToSent()
      }, SENT_MESSAGE_WAIT_MS)

      onSend?.(newMessages)
    },
    [messageIdGenerator, onSend, user, fieldText, resetInputToolbar, scrollToSent, getReplyMessage, clearReply, editStore, stopEdit, actionCallbacksRef]
  )

  const setText = useCallback(
    (text: string) => {
      if (props.text !== undefined && editStore.get()) {
        textStore.set(text)
        return
      }

      props.textInputProps?.onChangeText?.(text)

      // Only set state if it's not being overridden by a prop.
      if (props.text === undefined)
        textStore.set(text)
      notifyDraft(text)
    },
    [props.text, props.textInputProps, notifyDraft, textStore, editStore]
  )
  useInsertionEffect(() => {
    changeTextRef.current = setText
    sendRef.current = messages => _onSend(messages, false)
  })

  // React Native calls `onChange` right before `onChangeText`. A change without one is an edit of
  // the text JavaScript has (the emoji keyboard's), and so is one without a count: the browser's
  // field is never behind.
  const reported = useRef<{ text: string, changedAt: number } | null>(null)
  const _onChange = useCallback((event: TextInputChangeEvent) => {
    const { text, eventCount } = event.nativeEvent
    reported.current = typeof eventCount === 'number' ? { text, changedAt: event.timeStamp } : null
    textInputProps?.onChange?.(event)
  }, [textInputProps])
  const _onChangeText = useCallback((text: string) => {
    const change = reported.current
    reported.current = null
    if (change?.text === text) {
      setText(fieldText.read(text, change.changedAt))
    } else {
      fieldText.edit(text)
      setText(text)
    }
  }, [fieldText, setText])

  const onTextShown = useCallback((text: string) => {
    const caret = fieldText.onShown(text)
    if (caret !== null)
      setCaret(textInputRef, caret)
  }, [fieldText, textInputRef])

  // The composer's send keeps one identity: it is an event handler, and a new one each time
  // the app's `onSend` or the reply/edit state changed re-rendered the whole composer.
  const onSendRef = useRef(_onSend)
  useInsertionEffect(() => {
    onSendRef.current = _onSend
  })
  const composerOnSend = useCallback((messages?: TMessage[], shouldResetInputToolbar?: boolean) =>
    onSendRef.current(messages, shouldResetInputToolbar)
  , [])

  const composerTextInputProps = useMemo(() => ({
    ...textInputProps,
    onChange: _onChange,
    onChangeText: _onChangeText,
    ref: textInputRef,
  }), [textInputProps, _onChange, _onChangeText, textInputRef])

  const inputToolbarFragment = useMemo(() => {
    const inputToolbarProps = {
      ...props,
      onSend: composerOnSend,
      textInputProps: composerTextInputProps,
      // Reply preview props
      onClearReply: clearReply,
      onCancelEdit: stopEdit,
      renderReplyPreview,
      replyPreviewContainerStyle,
      replyPreviewTextStyle,
    }

    return (
      <ComposerHost
        textStore={textStore}
        onTextShown={onTextShown}
        controlledText={props.text}
        replyStore={replyStore}
        controlledReply={replyMessageProp}
        editStore={editStore as unknown as Store<IMessage | null>}
        render={renderInputToolbar}
        props={inputToolbarProps}
      />
    )
  }, [
    composerOnSend,
    textStore,
    onTextShown,
    props,
    renderInputToolbar,
    composerTextInputProps,
    replyStore,
    replyMessageProp,
    clearReply,
    editStore,
    stopEdit,
    renderReplyPreview,
    replyPreviewContainerStyle,
    replyPreviewTextStyle,
  ])

  useEffect(() => {
    if (props.text !== undefined && !editStore.get())
      textStore.set(props.text)
  }, [props.text, textStore, editStore])

  return { inputToolbarFragment, sendGreeting }
}
