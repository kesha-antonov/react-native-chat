import React, { useState, useMemo, useCallback, useRef } from 'react'
import {
  StyleSheet,
  View,
  StyleProp,
  ViewStyle,
  TextStyle,
  Text } from 'react-native'
import { TouchableOpacity } from './components/TouchableOpacity'
import { useLabels } from './hooks/useLabels'
import { useTheme, useThemedStyles } from './hooks/useTheme'
import { warning } from './logging'
import { IMessage, Reply } from './Models'
import stylesCommon from './styles'
import { ChatTheme } from './Theme'

const createStyles = (theme: ChatTheme) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: 300,
  },
  quickReply: {
    borderWidth: 1,
    maxWidth: 200,
    paddingVertical: 7,
    paddingHorizontal: 12,
    minHeight: 50,
    borderRadius: 13,
    margin: 3,
  },
  quickReplyText: {
    overflow: 'visible',
  },
  sendLink: {
    borderWidth: 0,
  },
  sendLinkText: {
    color: theme.colors.accent,
    fontWeight: '600',
    fontSize: 17,
  },
})

export interface QuickRepliesProps<TMessage extends IMessage = IMessage> {
  nextMessage?: TMessage
  currentMessage: TMessage
  color?: string
  sendText?: string
  quickReplyStyle?: StyleProp<ViewStyle>
  quickReplyTextStyle?: StyleProp<TextStyle>
  quickReplyContainerStyle?: StyleProp<ViewStyle>
  onQuickReply?(reply: Reply[]): void
  renderQuickReplySend?(): React.ReactNode
}

const sameReply = (currentReply: Reply) => (reply: Reply) =>
  currentReply.value === reply.value

const diffReply = (currentReply: Reply) => (reply: Reply) =>
  currentReply.value !== reply.value

export function QuickReplies ({
  currentMessage,
  nextMessage,
  color: colorProp,
  quickReplyStyle,
  quickReplyTextStyle,
  quickReplyContainerStyle,
  onQuickReply,
  sendText,
  renderQuickReplySend,
}: QuickRepliesProps<IMessage>) {
  const theme = useTheme()
  const labels = useLabels()
  const styles = useThemedStyles(createStyles)
  const color = colorProp ?? theme.colors.accent
  const sendLabel = sendText ?? labels.send

  const { type } = currentMessage!.quickReplies!
  const [replies, setReplies] = useState<Reply[]>([])
  // The choices as of the last tap: more than one may come before a render.
  const chosen = useRef<Reply[]>([])

  const shouldComponentDisplay = useMemo(() => {
    const hasReplies = !!currentMessage && !!currentMessage!.quickReplies
    const hasNext = !!nextMessage && !!nextMessage!._id
    const keepIt = currentMessage!.quickReplies!.keepIt

    if (hasReplies && !hasNext)
      return true

    if (hasReplies && hasNext && keepIt)
      return true

    return false
  }, [currentMessage, nextMessage])

  const send = useCallback((repliesData: Reply[]) => {
    onQuickReply?.(
      repliesData.map((reply: Reply) => ({
        ...reply,
        messageId: currentMessage!._id,
      }))
    )
  }, [onQuickReply, currentMessage])

  const handlePress = useCallback(
    (reply: Reply) => () => {
      if (currentMessage) {
        const { type } = currentMessage.quickReplies!
        switch (type) {
          case 'radio': {
            send([reply])
            return
          }
          case 'checkbox': {
            chosen.current = chosen.current.find(sameReply(reply))
              ? chosen.current.filter(diffReply(reply))
              : [...chosen.current, reply]
            setReplies(chosen.current)

            return
          }
          default: {
            warning(`onQuickReply unknown type: ${type}`)
          }
        }
      }
    },
    [currentMessage, send]
  )

  const sendChosen = useCallback(() => {
    if (chosen.current.length)
      send(chosen.current)
  }, [send])

  const renderSendButton = useMemo(() => {
    if (!replies.length)
      return null

    return (
      <TouchableOpacity
        style={[stylesCommon.centerItems, styles.quickReply, styles.sendLink]}
        onPress={sendChosen}
      >
        {renderQuickReplySend?.() || (
          <Text style={styles.sendLinkText}>{sendLabel}</Text>
        )}
      </TouchableOpacity>
    )
  }, [replies, sendChosen, renderQuickReplySend, sendLabel, styles])

  if (!shouldComponentDisplay)
    return null

  return (
    <View style={[styles.container, quickReplyContainerStyle]}>
      {currentMessage!.quickReplies!.values.map(
        (reply: Reply, index: number) => {
          const selected =
            type === 'checkbox' && replies.find(sameReply(reply))

          return (
            <TouchableOpacity
              onPress={handlePress(reply)}
              style={[
                stylesCommon.centerItems,
                styles.quickReply,
                quickReplyStyle,
                { borderColor: color },
                selected && { backgroundColor: color },
              ]}
              key={`${reply.value}-${index}`}
            >
              <Text
                numberOfLines={10}
                ellipsizeMode='tail'
                style={[
                  styles.quickReplyText,
                  { color: selected ? '#fff' : color },
                  quickReplyTextStyle,
                ]}
              >
                {reply.title}
              </Text>
            </TouchableOpacity>
          )
        }
      )}
      {renderSendButton}
    </View>
  )
}
