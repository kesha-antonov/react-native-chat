import { Platform, StyleSheet } from 'react-native'
import { multiplyAlpha } from '../colorUtils'
import { layoutDirection } from '../layoutDirection'
import { ChatTheme } from '../Theme'

export const createThemedStyles = (theme: ChatTheme) => StyleSheet.create({
  // The chat's wallpaper (or `colors.background`) is painted behind the list by `Chat`.
  root: {
    backgroundColor: 'transparent',
  },
  scrollChevron: {
    ...layoutDirection('ltr'),
    width: 10,
    height: 10,
    marginTop: -3,
    borderColor: theme.colors.scrollToBottomIcon,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  scrollToBottomBadge: {
    backgroundColor: theme.colors.scrollToBottomBadge,
  },
  scrollToBottomPressed: {
    backgroundColor: multiplyAlpha(theme.colors.scrollToBottomIcon, 0.15),
  },
  // The unread counter: 13 bold white.
  scrollToBottomBadgeText: {
    color: theme.colors.scrollToBottomBadgeText,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  // Carries the icon color for an overridden chevron icon.
  chevronColor: {
    color: theme.colors.scrollToBottomIcon,
  },
})

export default StyleSheet.create({
  contentContainerStyle: {
    flexGrow: 1,
    justifyContent: 'flex-start',
  },
  messagesContainer: {
    paddingBottom: 10,
  },
  // `renderChatEmpty` has the whole list to fill. The list gives it none in a chat aligned to the top.
  emptyList: {
    flexGrow: 1,
  },
  // Rows above the list's top edge are drawn: `ListFrame` shows them when the list gets more
  // room, before the list itself has grown into it. In a browser `overflow` is also what makes an
  // element scroll: a visible one there left the list as tall as its messages, and still.
  list: {
    flex: 1,
    ...(Platform.OS === 'web' ? undefined : { overflow: 'visible' }),
  },
  // The scroll-to-bottom button: a 44pt glass circle about 7 from the screen edge and 10
  // above the composer island.
  scrollToBottom: {
    position: 'absolute',
    right: 7,
    bottom: 6,
    zIndex: 999,
  },
  // The counter is a 23pt pill centred on the circle's top edge.
  scrollToBottomBadgePosition: {
    position: 'absolute',
    top: -11.5,
    alignSelf: 'center',
  },
  scrollToBottomBadge: {
    minWidth: 23,
    height: 23,
    borderRadius: 11.5,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollToBottomContent: {
    height: 44,
    width: 44,
    borderRadius: 22,
  },
  scrollToBottomSurface: {
    borderRadius: 22,
  },
  scrollToBottomPressed: {
    ...StyleSheet.absoluteFill,
    borderRadius: 22,
  },
})
