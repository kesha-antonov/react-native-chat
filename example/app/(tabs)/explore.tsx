import React from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { ChatAppearanceName } from '@kesha-antonov/react-native-chat'
import { Href, useRouter } from 'expo-router'
import { Touchable } from 'react-native-gesture-handler'
import { SafeAreaView } from 'react-native-safe-area-context'

import { APPEARANCES, setAppearance, setThemeMode, THEME_MODES, ThemeMode, useAppearance, useThemeMode } from '@/components/appearance'
import { OptionChips } from '@/components/chat-examples/OptionChips'
import { ThemedText } from '@/components/themed-text'
import { ThemedView } from '@/components/themed-view'
import { useThemeColor } from '@/hooks/use-theme-color'

type ChatExample = 'basic' | 'customized-rendering' | 'slack' | 'links' | 'reply' | 'ai-bot' | 'reactions' | 'reaction-icons' | 'context-menu' | 'media' | 'loading' | 'theming' | 'localization' | 'day-animated' | 'keyboard-provider' | 'collapsing-header' | 'aligned-top'

const examples: Array<{ id: ChatExample, title: string, description: string }> = [
  { id: 'ai-bot', title: 'AI Bot (Streaming + Markdown)', description: 'Streamed assistant replies with a typing cursor, Stop button, and markdown rendering' },
  { id: 'reactions', title: 'Reactions', description: 'Your own quick reactions bar; the chevron opens the built-in full emoji grid' },
  { id: 'reaction-icons', title: 'Reaction Icons', description: 'Reactions as keys of your own, drawn with an icon set through renderReactionIcon' },
  { id: 'context-menu', title: 'Context Menu', description: 'Long-press menu: built-in actions, Edit / Pin / Delete callbacks and a custom action' },
  { id: 'media', title: 'Media & Voice', description: 'Audio, video and location messages, hold-to-record voice notes, and video recording' },
  { id: 'loading', title: 'Loading States', description: 'Download and upload rings, the sending clock, failed messages, image placeholders and history loading' },
  { id: 'theming', title: 'Theming & Icons', description: 'Token overrides on top of the appearance picked above, and icons from the icon registry' },
  { id: 'localization', title: 'Localization (i18n)', description: 'Switch UI language at runtime; built-in en/es/fr/de/ru + custom labels' },
  { id: 'basic', title: 'Basic Example', description: 'Defaults only: emoji keyboard, attachment menu, voice and round video notes, load earlier' },
  { id: 'links', title: 'Links & Patterns', description: 'Phone numbers, emails, URLs, hashtags, and mentions' },
  { id: 'customized-rendering', title: 'Customized Rendering', description: 'Customized chat with all rendering options' },
  { id: 'slack', title: 'Slack Style', description: 'Slack-like message styling' },
  { id: 'reply', title: 'Reply Example', description: 'Example demonstrating reply functionality' },
  { id: 'day-animated', title: 'Day Animated', description: 'Multi-day chat with Load earlier for testing the animated day header' },
  { id: 'keyboard-provider', title: 'App KeyboardProvider', description: 'Bare Chat under the app-level KeyboardProvider, with no keyboard props (issue #11)' },
  { id: 'collapsing-header', title: 'Collapsing Header', description: 'A title above the chat that collapses while the keyboard is open (issue #37)' },
  { id: 'aligned-top', title: 'Top Aligned (short chat)', description: 'isAlignedTop false / true / auto on a short chat, with optional very tall bubbles' },
]

export default function ExploreScreen () {
  const appearance = useAppearance()
  const themeMode = useThemeMode()
  const router = useRouter()
  const backgroundColor = useThemeColor({}, 'background')
  const borderColor = useThemeColor({ light: '#e0e0e0', dark: '#444' }, 'icon')

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor }]} edges={['top']}>
      <ScrollView style={styles.fill}>
        <ThemedView style={styles.titleContainer}>
          <ThemedText type='title'>Explore Chat Examples</ThemedText>
        </ThemedView>
        <ThemedView style={styles.description}>
          <ThemedText>
            Choose from different chat implementations to see various features and styling options.
          </ThemedText>
        </ThemedView>
        {/* One `appearance` for every demo and the Chats tab, as an app would set it once. */}
        <OptionChips
          title='Appearance'
          options={APPEARANCES.map(option => ({ ...option, isActive: option.id === appearance }))}
          onPress={id => setAppearance(id as ChatAppearanceName)}
        />
        <OptionChips
          title='Theme'
          options={THEME_MODES.map(option => ({ ...option, isActive: option.id === themeMode }))}
          onPress={id => setThemeMode(id as ThemeMode)}
        />
        <View style={styles.examplesContainer}>
          {examples.map(example => (
            <Touchable
              key={example.id}
              underlayColor='black'
              style={[styles.exampleCard, { borderColor }]}
              onPress={() => router.push(`/chat/${example.id}` as Href)}
            >
              <ThemedText type='subtitle' style={styles.exampleTitle}>
                {example.title}
              </ThemedText>
              <ThemedText style={styles.exampleDescription}>
                {example.description}
              </ThemedText>
              <ThemedText type='link' style={styles.tryButton}>
                Try it →
              </ThemedText>
            </Touchable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  titleContainer: {
    padding: 20,
    paddingBottom: 10,
  },
  description: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  examplesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  exampleCard: {
    width: '48.5%',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  exampleTitle: {
    marginBottom: 2,
    fontSize: 16,
    lineHeight: 20,
  },
  exampleDescription: {
    opacity: 0.7,
    marginBottom: 6,
    fontSize: 13,
    lineHeight: 17,
  },
  // Pinned to the card's bottom, so "Try it" lines up across a row of cards of different text lengths.
  tryButton: {
    alignSelf: 'flex-start',
    marginTop: 'auto',
  },
})
