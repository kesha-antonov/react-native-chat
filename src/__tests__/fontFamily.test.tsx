import React from 'react'
import { StyleSheet } from 'react-native'
import { render } from '@testing-library/react-native'

import { Chat, defaultLightTheme, IMessage, resolveTheme } from '..'
import { waitForRows } from './waitForRows'

const ALICE = { _id: 2, name: 'Alice' }
const message = (id: number, extra: Partial<IMessage> = {}): IMessage => ({
  _id: id,
  text: `message ${id}`,
  user: ALICE,
  createdAt: new Date(2024, 0, 1, 12, id).getTime(),
  ...extra,
})

describe('theme.fontFamily', () => {
  it('reaches every typography text, and one of them can have its own', () => {
    const { typography } = resolveTheme('light', { fontFamily: 'Inter', typography: { senderName: { fontFamily: 'Inter-Medium' } } })
    expect(typography.message.fontFamily).toBe('Inter')
    expect(typography.composer.fontFamily).toBe('Inter')
    expect(typography.senderName).toEqual({ ...defaultLightTheme.typography.senderName, fontFamily: 'Inter-Medium' })
    expect(resolveTheme('light').typography.message.fontFamily).toBeUndefined()
  })

  it('draws the messages, the file card and the composer with it', async () => {
    const { getByText, getByPlaceholderText } = await render(
      <Chat
        messages={[
          message(2, { text: '', file: { uri: 'https://example.com/a.pdf', name: 'report.pdf', size: 2048 } }),
          message(1, { system: true, text: 'Alice joined' }),
        ]}
        onSend={() => {}}
        user={{ _id: 1 }}
        theme={{ fontFamily: 'Inter' }}
      />
    )
    await waitForRows()
    const fontOf = (element: { props: Record<string, unknown> }) =>
      (StyleSheet.flatten(element.props.style as object) as { fontFamily?: string }).fontFamily
    for (const text of ['report.pdf', 'PDF', '2 KB', 'Alice joined'])
      expect(fontOf(getByText(text))).toBe('Inter')
    expect(fontOf(getByPlaceholderText('Type a message...'))).toBe('Inter')
  })
})
