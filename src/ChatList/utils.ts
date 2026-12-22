import dayjs from 'dayjs'

import { hasVideoContent } from '../components/mediaTransfer'
import { ChatLabels } from '../i18n'
import { IMessage, User } from '../Models'
import { ChatListItem } from './types'

const timeOf = (message?: IMessage) => (message?.createdAt ? new Date(message.createdAt).getTime() : 0)

/** Pinned chats first, in the order given, then the rest by their newest message. */
export function sortChats<TChat extends ChatListItem> (chats: TChat[]): TChat[] {
  const pinned = chats.filter(chat => chat.isPinned)
  const rest = chats
    .filter(chat => !chat.isPinned)
    .sort((a, b) => timeOf(b.lastMessage) - timeOf(a.lastMessage))
  return [...pinned, ...rest]
}

/** The default search: the title or the last message's text contains the query. */
export function matchesChatQuery (chat: ChatListItem, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle)
    return true
  return chat.title.toLowerCase().includes(needle) ||
    !!chat.lastMessage?.text?.toLowerCase().includes(needle)
}

/** A short day and month in the language's own order: its medium date without the year. */
function dayMonthFormat (locale: string): string {
  // `ll` is dayjs's too, for the few languages that define it, but missing from its types.
  const formats: { ll?: string, LL?: string } | undefined = dayjs.Ls[locale]?.formats
  const full = formats?.ll ?? formats?.LL?.replace('MMMM', 'MMM')
  const short = full
    // The year in front (`YYYY` and the character for it, in Chinese, Japanese and Korean) or at the end.
    ?.replace(/^YYYY\S?\s*(?=M)|[\s,.]*(?:\[[^\]]*\]\s*)?YYYY.*$/, '')
    .trim()
  return short && short !== full ? short : 'MMM D'
}

/**
 * The time on a row: the time today, the weekday within a week, the day and month this year,
 * and the full date before that.
 */
export function formatChatListDate (
  date: Date | number,
  locale?: string,
  formats?: { timeFormat?: string, dateFormat?: string }
): string {
  const value = locale ? dayjs(date).locale(locale) : dayjs(date)
  const now = dayjs()
  if (value.isSame(now, 'day'))
    return value.format(formats?.timeFormat ?? 'LT')
  if (now.diff(value, 'day') < 7)
    return value.format('ddd')
  if (formats?.dateFormat)
    return value.format(formats.dateFormat)
  if (value.isSame(now, 'year'))
    return value.format(dayMonthFormat(value.locale()))
  return value.format('L')
}

/** Initials: the first letters of the first two words. */
export function getInitials (title: string | undefined): string {
  // A chat whose title has not loaded yet draws an empty circle rather than throwing.
  const words = (title ?? '').replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map(word => word[0]).join('').toUpperCase()
}

export interface ChatPreview {
  /** "You: " or "Anna: " in groups. */
  prefix?: string
  /** "Photo", "Voice message"... when the message has no text. */
  attachment?: string
  text: string
  /** A photo's thumbnail, drawn before the text. */
  thumbnail?: string
}

const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0]

// A row shows one line, so the start of the message is enough. Cut first, because several
// patterns below cost the square of the text and a message is whatever its sender typed.
const PREVIEW_SOURCE_LENGTH = 1000

/** Markdown as plain text, for a one-line preview: links keep their text, markers go. */
export function stripMarkdown (text: string): string {
  return text
    .slice(0, PREVIEW_SOURCE_LENGTH)
    .replace(/```[\s\S]*?```/g, match => match.replace(/```\w*/g, ''))
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_\n]+)[*_](?=[^\w*]|$)/g, '$1$2')
}

/** The second line of a row for its newest message. */
export function getChatPreview (chat: ChatListItem, labels: ChatLabels, user?: User): ChatPreview {
  const message = chat.lastMessage
  if (!message)
    return { text: '' }

  const isMine = user != null && message.user?._id === user._id
  const sender = isMine ? labels.chatListYou : firstName(message.user?.name)
  const prefix = chat.kind === 'group' && !message.system && sender ? `${sender}: ` : undefined

  const attachment = message.image
    ? labels.chatListPhoto
    : message.videoNote
      ? labels.videoMessage
      : hasVideoContent(message)
        ? labels.video
        : message.audio
          ? labels.voiceMessage
          : message.file
            ? message.file.name || labels.chatListFile
            : message.location
              ? labels.location
              : undefined

  return {
    prefix,
    attachment: attachment && message.text ? undefined : attachment,
    text: message.text ? stripMarkdown(message.text).replace(/\s+/g, ' ').trim() : '',
    thumbnail: message.image,
  }
}
