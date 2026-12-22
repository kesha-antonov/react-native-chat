import React from 'react'
import { StyleSheet } from 'react-native'
import { fireEvent, render } from '@testing-library/react-native'

import { BasicMarkdown } from '../components/BasicMarkdown'

const textOf = (node: any): string => {
  if (node == null)
    return ''
  if (typeof node === 'string')
    return node
  return Array.isArray(node) ? node.map(textOf).join('') : textOf(node.children)
}

const show = async (text: string, props: Record<string, unknown> = {}) => {
  const utils = await render(<BasicMarkdown text={text} {...props} />)
  return { ...utils, shown: textOf(utils.toJSON()) }
}

describe('BasicMarkdown inline text', () => {
  it('renders bold italic without stray markers', async () => {
    expect((await show('a ***both*** b')).shown).toBe('a both b')
    expect((await show('*a **b** c* d')).shown).toBe('a b c d')
  })

  it('leaves asterisks used as a multiplication sign alone', async () => {
    expect((await show('2 * 3 * 4 = 24')).shown).toBe('2 * 3 * 4 = 24')
  })

  it('opens a link target with brackets or a title', async () => {
    const onLinkPress = jest.fn()
    const wiki = await show('[w](https://en.wikipedia.org/wiki/Foo_(bar)) ok', { onLinkPress })
    expect(wiki.shown).toBe('w ok')
    await fireEvent.press(wiki.getByText('w'))
    expect(onLinkPress).toHaveBeenLastCalledWith('https://en.wikipedia.org/wiki/Foo_(bar)')

    const titled = await show('[t](https://a.com "A title")', { onLinkPress })
    await fireEvent.press(titled.getByText('t'))
    expect(onLinkPress).toHaveBeenLastCalledWith('https://a.com')

    const cited = await show('fact [[1]](https://a.com/1)', { onLinkPress })
    await fireEvent.press(cited.getByText('[1]'))
    expect(onLinkPress).toHaveBeenLastCalledWith('https://a.com/1')
  })

  it('leaves the end of the sentence out of a bare link', async () => {
    const onLinkPress = jest.fn()
    const { shown, getByText } = await show('See (https://a.com/b).', { onLinkPress })
    expect(shown).toBe('See (https://a.com/b).')
    await fireEvent.press(getByText('https://a.com/b'))
    expect(onLinkPress).toHaveBeenCalledWith('https://a.com/b')
  })

  it('parses hostile text in bounded time', async () => {
    for (const text of ['['.repeat(200_000), '*a '.repeat(60_000), '[a '.repeat(60_000)]) {
      const start = process.hrtime.bigint()
      await render(<BasicMarkdown text={text} />)
      expect(Number(process.hrtime.bigint() - start) / 1e6).toBeLessThan(1500)
    }
  })

  it('marks highlighted words', async () => {
    const { getAllByText } = await show('a Foo and **foo**', { highlight: { text: 'foo', style: { color: 'red' } } })
    for (const word of ['Foo', 'foo'])
      expect(getAllByText(word).some(node => StyleSheet.flatten(node.props.style).color === 'red')).toBe(true)
  })
})
