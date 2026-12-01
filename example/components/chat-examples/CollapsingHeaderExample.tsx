import React, { useEffect, useMemo, useState } from 'react'
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native'
import { Chat, IMessage } from '@kesha-antonov/react-native-chat'
import { KeyboardEvents } from 'react-native-keyboard-controller'
import { useAppearance } from '@/components/appearance'
import { useDemoSend } from './useDemoSend'

const HEADER_EXPANDED = 148
const HEADER_COLLAPSED = 52

/**
 * The screen from issue #37: a title above the chat collapses as the keyboard opens and expands
 * once it has closed, so the chat's height changes from the top while the keyboard moves. The
 * rows above the composer must stay where they are on every frame, scrolled up or at the newest
 * message. Tap the title to close the keyboard.
 */
export default function CollapsingHeaderExample () {
  const appearance = useAppearance()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [messages, setMessages] = useState<IMessage[]>(() =>
    Array.from({ length: 60 }, (_, i) => ({
      _id: i + 1,
      text: `Message #${60 - i}`,
      createdAt: new Date(Date.now() - i * 60000),
      user: { _id: (i % 2) + 1, name: i % 2 === 0 ? 'Developer' : 'John Doe' },
    }))
  )

  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardWillShow', () => setIsCollapsed(true))
    const hide = KeyboardEvents.addListener('keyboardDidHide', () => setIsCollapsed(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  const user = useMemo(() => ({ _id: 1 }), [])

  const onSend = useDemoSend(setMessages)

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.header, { height: isCollapsed ? HEADER_COLLAPSED : HEADER_EXPANDED }]}
        onPress={Keyboard.dismiss}
      >
        <Text style={styles.title}>Conversation title</Text>
      </Pressable>
      <View style={styles.container}>
        <Chat
          appearance={appearance}
          messages={messages}
          user={user}
          onSend={onSend}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#3b6ea5',
  },
  title: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
})
