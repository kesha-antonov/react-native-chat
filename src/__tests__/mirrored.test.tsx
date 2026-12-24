import React from 'react'
import { I18nManager, StyleSheet } from 'react-native'
import { renderHook } from '@testing-library/react-native'

import { Chat } from '../Chat'
import { useIsMirrored } from '../hooks/useIsMirrored'
import { useIsRTL } from '../hooks/useIsRTL'
import { resolveIsRTL } from '../rtl'
import { render } from './renderWithGestureRoot'
import { waitForRows } from './waitForRows'

const setNativeRTL = (isRTL: boolean) => jest.replaceProperty(I18nManager, 'isRTL', isRTL)

describe('the direction of a chat', () => {
  afterEach(() => jest.restoreAllMocks())

  it('follows the locale, a natively right-to-left app, and `forceRTL` over both', () => {
    expect(resolveIsRTL('en')).toBe(false)
    expect(resolveIsRTL('ar')).toBe(true)
    expect(resolveIsRTL('ar', false)).toBe(false)
    setNativeRTL(true)
    expect(resolveIsRTL('en')).toBe(true)
    expect(resolveIsRTL('ar')).toBe(true)
    expect(resolveIsRTL('en', false)).toBe(false)
  })

  it('is mirrored by the library only where React Native does not', async () => {
    const outside = async () => (await renderHook(() => [useIsRTL(), useIsMirrored()])).result.current
    expect(await outside()).toEqual([false, false])
    setNativeRTL(true)
    expect(await outside()).toEqual([true, false])
  })

  const sideOfOwnMessage = async (locale: string, forceRTL?: boolean) => {
    const { getByText } = await render(
      <Chat
        messages={[{ _id: 1, text: 'mine', createdAt: new Date(2026, 1, 1), user: { _id: 1 } }]}
        user={{ _id: 1 }}
        onSend={() => {}}
        locale={locale}
        forceRTL={forceRTL}
      />
    )
    await waitForRows()
    let host = getByText('mine').parent
    let side: string | undefined
    while (host) {
      const { flexDirection, alignItems, justifyContent } = StyleSheet.flatten(host.props.style) ?? {}
      // The message's row (`Message/styles`).
      if (flexDirection === 'row' && alignItems === 'flex-end' && justifyContent)
        side = justifyContent
      host = host.parent
    }
    return side
  }

  it('puts own messages at the start in a right-to-left chat', async () => {
    const plain = await sideOfOwnMessage('en')
    const mirrored = await sideOfOwnMessage('ar')
    expect(plain).toBe('flex-end')
    expect(mirrored).toBe('flex-start')
  })

  it('leaves that to React Native in an app that is right to left itself', async () => {
    setNativeRTL(true)
    expect(await sideOfOwnMessage('ar')).toBe('flex-end')
    expect(await sideOfOwnMessage('en')).toBe('flex-end')
    expect(await sideOfOwnMessage('ar', false)).toBe('flex-start')
  })
})
