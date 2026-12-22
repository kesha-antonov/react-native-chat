import React from 'react'
import {
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
} from 'react-native'

import { useThemedStyles } from '../hooks/useTheme'
import { scanRanges } from '../linkParser'
import { openLinkUrl } from '../safeUrl'
import { ChatTheme } from '../Theme'
import { trimUrlEnd } from '../urlText'
import { HIGHLIGHT_STYLE, splitHighlights, TextHighlight } from './textHighlight'

/**
 * Dependency-free markdown renderer used when the optional
 * `react-native-streamdown` peer is not installed. It is intentionally small but
 * covers what AI/streamed replies actually use: headings, bullet/ordered lists,
 * blockquotes, fenced and inline code, bold/italic/strikethrough, and links
 * (both `[text](url)` and bare URLs). Unterminated markers (a half-written
 * `**bold` or an unclosed code fence) render gracefully as plain text, so it is
 * safe to feed token-by-token while streaming.
 */

const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' })

// Inline tokens, tried left-to-right at each position:
// `code` | ***bold italic*** | **bold** | *italic* | ~~strike~~ | [text](url "title") | bare url
// An asterisk next to a space on the inside is a multiplication sign or a bullet, not italic.
// A link's text and its target may each hold one level of brackets: [[1]](.../Foo_(bar)).
const INLINE_RE = /`([^`]+)`|\*\*\*(?=\S)([\s\S]+?)\*\*\*|\*\*([\s\S]+?)\*\*|\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)|~~([\s\S]+?)~~|\[((?:[^[\]]|\[[^[\]]*\])+)\]\(\s*((?:[^\s()]|\([^\s()]*\))+)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)|(https?:\/\/[^\s<>]+)/

type MdStyles = ReturnType<typeof createStyles>

function openUrl (url: string, onLinkPress?: (url: string) => void) {
  if (onLinkPress)
    onLinkPress(url)
  else
    openLinkUrl(url)
}

interface InlineOptions {
  styles: MdStyles
  linkStyle?: StyleProp<TextStyle>
  onLinkPress?: (url: string) => void
  /** Words to mark (`Chat`'s `highlightText`), in code and links too. */
  highlight?: TextHighlight | null
}

/** Text with the highlighted words in marked spans. */
function renderPlain (text: string, key: string, { highlight }: InlineOptions): React.ReactNode[] {
  if (!highlight)
    return [text]
  return splitHighlights(text, highlight.text).map((part, index) => part.isMatch
    ? <Text key={`${key}-m${index}`} style={[HIGHLIGHT_STYLE, highlight.style]}>{part.text}</Text>
    : part.text)
}

// Parse a single line/segment of inline markdown into React text nodes. Returns
// an array suitable to drop inside a parent <Text> (so color/size are inherited).
function parseInline (text: string, keyBase: string, options: InlineOptions): React.ReactNode[] {
  // The pattern costs the square of the text it scans, and the text is whatever its sender
  // typed: a long one is parsed in pieces, and a huge run without a space is plain text.
  const nodes: React.ReactNode[] = []
  let end = 0
  for (const [from, to] of scanRanges(text)) {
    if (from > end)
      nodes.push(...renderPlain(text.slice(end, from), `${keyBase}.p${end}`, options))
    nodes.push(...parseInlineRange(text.slice(from, to), `${keyBase}.${from}`, options))
    end = to
  }
  if (end < text.length)
    nodes.push(...renderPlain(text.slice(end), `${keyBase}.p${end}`, options))
  return nodes
}

function parseInlineRange (text: string, keyBase: string, options: InlineOptions): React.ReactNode[] {
  const { styles, linkStyle, onLinkPress } = options
  const nodes: React.ReactNode[] = []
  let rest = text
  let i = 0

  const pushLink = (key: string, label: string, url: string) => {
    nodes.push(
      <Text key={key} style={[styles.link, linkStyle]} onPress={() => openUrl(url, onLinkPress)}>
        {renderPlain(label, key, options)}
      </Text>
    )
  }

  while (rest.length > 0) {
    const key = `${keyBase}.${i++}`
    const m = INLINE_RE.exec(rest)
    if (!m) {
      nodes.push(...renderPlain(rest, key, options))
      break
    }

    if (m.index > 0)
      nodes.push(...renderPlain(rest.slice(0, m.index), `${key}t`, options))

    const [, code, boldItalic, bold, italic, strike, label, target, bareUrl] = m
    let length = m[0].length
    if (code != null) {
      nodes.push(<Text key={key} style={styles.code}>{renderPlain(code, key, options)}</Text>)
    } else if (boldItalic != null) {
      nodes.push(<Text key={key} style={[styles.bold, styles.italic]}>{parseInline(boldItalic, key, options)}</Text>)
    } else if (bold != null) {
      nodes.push(<Text key={key} style={styles.bold}>{parseInline(bold, key, options)}</Text>)
    } else if (italic != null) {
      nodes.push(<Text key={key} style={styles.italic}>{parseInline(italic, key, options)}</Text>)
    } else if (strike != null) {
      nodes.push(<Text key={key} style={styles.strike}>{parseInline(strike, key, options)}</Text>)
    } else if (label != null) {
      pushLink(key, label, target)
    } else {
      const url = trimUrlEnd(bareUrl)
      length = url.length
      pushLink(key, url, url)
    }

    rest = rest.slice(m.index + length)
  }

  return nodes
}

export interface BasicMarkdownProps {
  text: string
  /** Base text style (color/size/weight) inherited by every block. */
  textStyle?: StyleProp<TextStyle>
  /** Position-aware link style (color), forwarded from MessageText. */
  linkStyle?: StyleProp<TextStyle>
  onLinkPress?: (url: string) => void
  /** Words to mark in the text (`Chat`'s `highlightText`). */
  highlight?: TextHighlight | null
  /**
   * Inline content after the last word (Bubble's reserved time). It flows onto the last line of a
   * closing paragraph, heading or list item, where the time sits; after a code block or a
   * quote it gets a line of its own.
   */
  trailing?: React.ReactNode
}

// A plain function rather than the component body: the block parser threads a mutable key
// counter and "last block" slot through local closures, which React Compiler cannot lower.
// Kept outside the component, the parse runs exactly as before and the compiler only
// memoizes its call.
function renderBlocks (
  text: string,
  options: InlineOptions,
  textStyle: StyleProp<TextStyle>,
  trailing: React.ReactNode
): React.ReactNode[] {
  const { styles } = options
  const lines = text.split('\n')
  const blocks: React.ReactNode[] = []
  let paragraph: string[] = []
  let key = 0
  // The last block, when it ends in text the trailing content can follow: rebuilt with it.
  let lastTextBlock: ((trailing: React.ReactNode) => React.ReactNode) | null = null
  const push = (block: React.ReactNode, withTrailing: ((trailing: React.ReactNode) => React.ReactNode) | null = null) => {
    blocks.push(block)
    lastTextBlock = withTrailing
  }

  const flushParagraph = () => {
    if (paragraph.length === 0)
      return

    const k = `p${key++}`
    const content = parseInline(paragraph.join('\n'), k, options)
    push(
      <Text key={k} style={[textStyle, styles.paragraph]}>{content}</Text>,
      end => <Text key={k} style={[textStyle, styles.paragraph, styles.last]}>{content}{end}</Text>
    )
    paragraph = []
  }

  for (let i = 0; i < lines.length;) {
    const line = lines[i]

    // Fenced code block (```lang ... ```), tolerant of a missing closing fence.
    if (/^```/.test(line.trim())) {
      flushParagraph()
      const codeLines: string[] = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i])
        i++
      }
      i++ // skip closing fence if present
      push(
        <View key={`c${key++}`} style={styles.codeBlock}>
          <Text style={[textStyle, styles.codeBlockText]}>{renderPlain(codeLines.join('\n'), `c${key}`, options)}</Text>
        </View>
      )
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      const level = heading[1].length
      const k = `h${key++}`
      const headingStyle = [textStyle, styles.heading, level <= 1 ? styles.h1 : level === 2 ? styles.h2 : null]
      const content = parseInline(heading[2], k, options)
      push(
        <Text key={k} style={headingStyle}>{content}</Text>,
        end => <Text key={k} style={[headingStyle, styles.last]}>{content}{end}</Text>
      )
      i++
      continue
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    const ordered = line.match(/^\s*(\d+)\.\s+(.*)$/)
    if (bullet || ordered) {
      flushParagraph()
      const k = `l${key++}`
      const marker = ordered ? `${ordered[1]}.` : '•'
      const content = ordered ? ordered[2] : bullet![1]
      const inline = parseInline(content, k, options)
      const item = (end?: React.ReactNode) => (
        <View key={k} style={[styles.listItem, end != null && styles.last]}>
          <Text style={[textStyle, styles.listMarker]}>{marker}</Text>
          <Text style={[textStyle, styles.listText]}>{inline}{end}</Text>
        </View>
      )
      push(item(), item)
      i++
      continue
    }

    const quote = line.match(/^>\s?(.*)$/)
    if (quote) {
      flushParagraph()
      const k = `q${key++}`
      push(
        <View key={k} style={styles.quote}>
          <Text style={[textStyle, styles.quoteText]}>
            {parseInline(quote[1], k, options)}
          </Text>
        </View>
      )
      i++
      continue
    }

    if (line.trim() === '') {
      flushParagraph()
      i++
      continue
    }

    paragraph.push(line)
    i++
  }

  flushParagraph()

  // TypeScript cannot see the assignment inside `push`.
  const finishLastBlock = lastTextBlock as ((trailing: React.ReactNode) => React.ReactNode) | null
  if (trailing != null) 
    if (finishLastBlock)
      blocks[blocks.length - 1] = finishLastBlock(trailing)
    else
      blocks.push(<Text key='trailing' style={textStyle}>{trailing}</Text>)

  return blocks
}

export const BasicMarkdown = ({ text, textStyle, linkStyle, onLinkPress, highlight, trailing }: BasicMarkdownProps) => {
  const styles = useThemedStyles(createStyles)

  return <View style={styles.root}>{renderBlocks(text, { styles, linkStyle, onLinkPress, highlight }, textStyle, trailing)}</View>
}

const createStyles = (theme: ChatTheme) => {
  const fontSize = theme.typography.message.fontSize
  const lineHeight = theme.typography.message.lineHeight ?? Math.round(fontSize * 1.3)

  return StyleSheet.create({
    root: {
    // Blocks stack vertically; spacing handled per-block.
    },
    paragraph: {
      marginBottom: 4,
    },
    // The closing block carries the time, so the bubble's own bottom padding is the gap.
    last: {
      marginBottom: 0,
    },
    bold: {
      fontWeight: '700',
    },
    italic: {
      fontStyle: 'italic',
    },
    strike: {
      textDecorationLine: 'line-through',
    },
    link: {
      color: theme.colors.accent,
      textDecorationLine: 'underline',
    },
    code: {
      fontFamily: MONO,
      fontSize: fontSize - 1,
      backgroundColor: 'rgba(127,127,127,0.18)',
    },
    codeBlock: {
      backgroundColor: 'rgba(127,127,127,0.16)',
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginVertical: 4,
    },
    codeBlockText: {
      fontFamily: MONO,
      fontSize: fontSize - 1,
    },
    heading: {
      fontWeight: '700',
      marginBottom: 4,
    },
    h1: {
      fontSize: fontSize + 5,
      lineHeight: lineHeight + 6,
    },
    h2: {
      fontSize: fontSize + 2,
      lineHeight: lineHeight + 3,
    },
    listItem: {
      flexDirection: 'row',
      marginBottom: 2,
    },
    listMarker: {
      marginRight: 6,
    },
    listText: {
      flex: 1,
    },
    quote: {
      borderLeftWidth: 3,
      borderLeftColor: 'rgba(127,127,127,0.5)',
      paddingLeft: 8,
      marginVertical: 4,
    },
    quoteText: {
      opacity: 0.85,
    },
  })
}
