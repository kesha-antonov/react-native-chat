import React from 'react'
import { Text } from 'react-native'
import { fireEvent, render } from '@testing-library/react-native'

import { LinkParser, LinkMatcher } from '../linkParser'

// Reads the rendered tree back as the list of link labels the user can press.
function pressableTexts (json: any): string[] {
  const found: string[] = []

  const walk = (node: any) => {
    if (!node || typeof node !== 'object')
      return

    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }

    if (node.props?.onPress && typeof node.children?.[0] === 'string')
      found.push(node.children[0])
    else
      walk(node.children)

  }

  walk(json)
  return found
}

async function links (text: string, props: Record<string, unknown> = {}): Promise<string[]> {
  const { toJSON } = await render(
    <LinkParser text={text} stripPrefix={false} TextComponent={Text} {...props} />
  )
  return pressableTexts(toJSON())
}

describe('LinkParser patterns', () => {
  // The default matchers used to rely on lookbehind assertions, which
  // JavaScriptCore on iOS/Safari < 16.4 refuses to parse - the SyntaxError
  // fired while loading the module and took the whole app down before <Chat />
  // ever rendered. See issue #19.
  it('does not use lookbehind assertions', () => {
    const source: string = require('fs').readFileSync(
      require('path').join(__dirname, '..', 'linkParser.tsx'),
      'utf8'
    )
    // Block comments are dropped so the ones explaining the fix don't count.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '')

    expect(code).not.toMatch(/\(\?<[=!]/)
  })

  it('links urls with and without a scheme', async () => {
    expect(await links('Check https://example.com now')).toEqual(['https://example.com'])
    expect(await links('visit www.example.com please')).toEqual(['www.example.com'])
    expect(await links(' www.foo.com')).toEqual(['www.foo.com'])
    expect(await links('go to example.com')).toEqual(['example.com'])
    expect(await links('sub.domain.co.uk/path')).toEqual(['sub.domain.co.uk/path'])
    expect(await links('see docs.example.com, please')).toEqual(['docs.example.com'])
    expect(await links('example.com:8080/a?b=1 and a.io?x=2')).toEqual(['example.com:8080/a?b=1', 'a.io?x=2'])
  })

  it('leaves the punctuation of the sentence out of the link', async () => {
    expect(await links('See https://example.com.')).toEqual(['https://example.com'])
    expect(await links('(see https://example.com/a).')).toEqual(['https://example.com/a'])
    expect(await links('"https://a.com", ok')).toEqual(['https://a.com'])
    expect(await links('https://en.wikipedia.org/wiki/Foo_(bar)')).toEqual(['https://en.wikipedia.org/wiki/Foo_(bar)'])
    expect(await links('type https:// or www... first')).toEqual([])
  })

  it('links emails without also linking their domain', async () => {
    expect(await links('mail me at john.doe@example.com ok')).toEqual(['john.doe@example.com'])
    expect(await links('foo@bar.co and baz@qux.io')).toEqual(['foo@bar.co', 'baz@qux.io'])
  })

  it('does not link a domain glued to a word or an email', async () => {
    expect(await links('@example.com')).toEqual([])
    expect(await links('xhttp://a.com')).toEqual(['http://a.com'])
  })

  it('links phone numbers but not version strings', async () => {
    expect(await links('call +1 (555) 123-4567 now')).toEqual(['+1 (555) 123-4567'])
    expect(await links('Version 1.2.3 released', { phone: true, url: false })).toEqual([])
    expect(await links('abc123 and 12ab')).toEqual([])
  })

  // A year, a price or a room number dialled when tapped.
  it('takes no short number for a phone number', async () => {
    expect(await links('room 305 in 2026 for 1500')).toEqual([])
    expect(await links('from 10 to 12 - 15')).toEqual([])
    expect(await links('call 12345')).toEqual(['12345'])
    expect(await links('call 1-23-45')).toEqual(['1-23-45'])
  })

  it('takes no date or price for a phone number', async () => {
    for (const text of [
      '2026-01-31', '31-01-2026', '31.1.2026', '(2026-01-31)', '2026-12-22 10:30', '31.01.2026 14.30', '31-01-2026 01-02-2026',
      '₡450.000', '₡ 1500000', '$1,450,000.00', 'US$450000', '1500000 ₽', '1 450 000€',
    ])
      expect(await links(`it says ${text} here`)).toEqual([])
  })

  it('leaves a date or price out of the phone number beside it', async () => {
    for (const text of ['2026-01-31 8888-7777', '31-01-2026 8888-7777', '8888-7777 2026-01-31', '$500 8888-7777', '8888-7777 $50', '8888-7777 1500 €'])
      expect(await links(text)).toEqual(['8888-7777'])
    expect(await links('$50 712 3456')).toEqual(['712 3456'])
    // Groups that only look like a date.
    expect(await links('call 55-11-2012-3456')).toEqual(['55-11-2012-3456'])
  })

  it('links every digit group of a phone number', async () => {
    for (const phone of ['+7 (916) 123-45-67', '+33 1 23 45 67 89', '06 12 34 56 78', '+380 44 123 45 67', '555-1234'])
      expect(await links(`call ${phone} now`)).toEqual([phone])
    expect(await links('555-1234\n555-6789')).toEqual(['555-1234', '555-6789'])
  })

  it('links hashtags and mentions when enabled', async () => {
    expect(await links('#hashtag and #another_one', { hashtag: true })).toEqual([
      '#hashtag',
      '#another_one',
    ])
    expect(await links('@mention and @user-name', { mention: true })).toEqual([
      '@mention',
      '@user-name',
    ])
    // A mention glued to a word - or the local part of an email - is not one.
    expect(await links('write me@ex.com', { mention: true })).toEqual(['me@ex.com'])
  })

  it('honours notPrecededBy on custom matchers', async () => {
    const matcher: LinkMatcher = {
      type: 'url',
      pattern: /cat/g,
      notPrecededBy: /[a-z]/,
      getLinkUrl: (text: string) => `https://example.com/${text}`,
    }

    expect(await links('cat bobcat cat', { matchers: [matcher] })).toEqual(['cat', 'cat'])
  })

  it('gives each custom matcher its own handler, even of the same type', async () => {
    const onIssue = jest.fn()
    const onPull = jest.fn()
    const { getByText } = await render(
      <LinkParser
        text='JIRA-1 and PR-5'
        matchers={[
          { type: 'url', pattern: /JIRA-\d+/g, onPress: onIssue },
          { type: 'url', pattern: /PR-\d+/g, onPress: onPull },
        ]}
      />
    )
    await fireEvent.press(getByText('PR-5'))
    expect(onPull).toHaveBeenCalledWith('PR-5', 'url')
    expect(onIssue).not.toHaveBeenCalled()
  })

  it('rescans from the next character when a match is rejected', async () => {
    // "abc" is rejected at index 1, yet "bc" still matches at index 2 - what a
    // real /(?<!x)a?bc/ produces. Merely skipping the rejected match would
    // resume past it and find nothing.
    const matcher: LinkMatcher = {
      type: 'url',
      pattern: /a?bc/g,
      notPrecededBy: /x/,
      getLinkUrl: (text: string) => text,
    }

    expect(await links('xabc', { matchers: [matcher] })).toEqual(['bc'])
    expect([...'xabc'.matchAll(/(?<!x)a?bc/g)].map(m => m[0])).toEqual(['bc'])
  })

  it('does not leak regex state between renders', async () => {
    const text = 'a.com and b.com'
    expect(await links(text)).toEqual(['a.com', 'b.com'])
    expect(await links(text)).toEqual(['a.com', 'b.com'])
    expect(await links(text)).toEqual(['a.com', 'b.com'])
  })
})
