import React, { useState } from 'react'
import { Text, View } from 'react-native'
import { fireEvent } from '@testing-library/react-native'

import { Chat, IMessage, InputToolbar } from '..'
import { render } from './renderWithGestureRoot'
import { waitForRows } from './waitForRows'

// The custom renderers are called as functions, so the hooks of one that is a component run as
// the hooks of whatever called it. A caller that skipped the call on some render lost them, and
// React threw "Rendered fewer hooks than expected".

const ME = { _id: 1, name: 'Me' }
const MESSAGES: IMessage[] = [{ _id: 1, text: 'hi', createdAt: 0, user: { _id: 2, name: 'Bot' } }]
const REPLY = { _id: 1, text: 'hi', user: { _id: 2, name: 'Bot' } }

/** A renderer with state: a tap counts up. */
const makeCounter = (name: string) => function Counter () {
  const [count, setCount] = useState(0)
  return <Text onPress={() => setCount(count + 1)}>{`${name} ${count}`}</Text>
}

const mountChat = async (ui: React.ReactElement) => {
  jest
    .spyOn(View.prototype as unknown as { measureInWindow: unknown }, 'measureInWindow' as never)
    .mockImplementation(((callback: (x: number, y: number) => void) => callback(0, 0)) as never)
  const utils = await render(ui)
  await fireEvent(utils.getByTestId('GC_WRAPPER'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  })
  await waitForRows()
  return utils
}

describe('custom renderers with hooks', () => {
  it.each([
    ['renderComposer'],
    ['renderSend'],
    ['renderActions'],
    ['renderAccessory'],
  ])('%s keeps its state when the toolbar renders on its own', async name => {
    const props = { [name]: makeCounter(name) }
    const utils = await render(<InputToolbar text='' {...props} />)
    await fireEvent.press(utils.getByText(`${name} 0`))
    expect(utils.getByText(`${name} 1`)).toBeTruthy()

    // The emoji panel opens: the toolbar renders again with the same props.
    await fireEvent.press(utils.getByLabelText('Emoji'))
    expect(utils.getByText(`${name} 1`)).toBeTruthy()

    await utils.rerender(<InputToolbar text='typed' {...props} />)
    expect(utils.getByText(`${name} 1`)).toBeTruthy()
  })

  it('renderReplyPreview may come and go', async () => {
    const renderReplyPreview = makeCounter('preview')
    const utils = await render(<InputToolbar text='' renderReplyPreview={renderReplyPreview} />)
    await utils.rerender(<InputToolbar text='' renderReplyPreview={renderReplyPreview} replyMessage={REPLY} />)
    await fireEvent.press(utils.getByText('preview 0'))
    await utils.rerender(<InputToolbar text='typed' renderReplyPreview={renderReplyPreview} replyMessage={REPLY} />)
    expect(utils.getByText('preview 1')).toBeTruthy()
    await utils.rerender(<InputToolbar text='' renderReplyPreview={renderReplyPreview} />)
    expect(utils.queryByText('preview 1')).toBeNull()
  })

  it('renderEmojiKeyboard and renderAttachmentMenu keep theirs', async () => {
    const utils = await render(
      <InputToolbar
        text=''
        emojiKeyboard={{ renderEmojiKeyboard: makeCounter('keyboard') }}
        attachments={{ pickers: { file: async () => [] }, renderAttachmentMenu: makeCounter('menu') }}
      />
    )
    await fireEvent.press(utils.getByLabelText('Emoji'))
    await fireEvent.press(utils.getByText('keyboard 0'))
    expect(utils.getByText('keyboard 1')).toBeTruthy()
    await fireEvent.press(utils.getByText('menu 0'))
    expect(utils.getByText('menu 1')).toBeTruthy()
  })

  it.each([
    ['renderInputToolbar'],
    ['renderChatFooter'],
  ])('%s keeps its state', async name => {
    const props = { [name]: makeCounter(name) }
    const utils = await mountChat(<Chat messages={MESSAGES} onSend={() => {}} user={ME} {...props} />)
    await fireEvent.press(utils.getByText(`${name} 0`))
    await fireEvent.press(utils.getByText(`${name} 1`))
    expect(utils.getByText(`${name} 2`)).toBeTruthy()
  })

  it('renderLoading may leave once the chat is ready', async () => {
    const utils = await mountChat(
      <Chat messages={MESSAGES} onSend={() => {}} user={ME} renderLoading={makeCounter('loading')} />
    )
    expect(utils.queryByText('loading 0')).toBeNull()
    expect(utils.getByText('hi')).toBeTruthy()
  })
})

describe('what a renderer may be', () => {
  it('keeps the state of an inline arrow, a new function on every render', async () => {
    const Counter = makeCounter('inline')
    const ui = (text: string) => (
      <InputToolbar text={text} renderSend={() => <Counter />} renderComposer={() => <Counter />} />
    )
    const utils = await render(ui(''))
    await fireEvent.press(utils.getAllByText('inline 0')[0])
    await fireEvent.press(utils.getByText('inline 0'))
    await utils.rerender(ui('typed'))
    expect(utils.getAllByText('inline 1')).toHaveLength(2)
  })

  it('takes a class, a memo component and an element', async () => {
    class ClassSend extends React.Component<{ text?: string }> {
      render () {
        return <Text>{`class ${this.props.text}`}</Text>
      }
    }
    const MemoSend = React.memo(function MemoSend ({ text }: { text?: string }) {
      return <Text>{`memo ${text}`}</Text>
    })
    const PlainSend = ({ text }: { text?: string }) => <Text>{`element ${text}`}</Text>

    const utils = await render(<InputToolbar text='a' renderSend={ClassSend as never} />)
    expect(utils.getByText('class a')).toBeTruthy()
    await utils.rerender(<InputToolbar text='b' renderSend={MemoSend as never} />)
    expect(utils.getByText('memo b')).toBeTruthy()
    await utils.rerender(<InputToolbar text='c' renderSend={(<PlainSend />) as never} />)
    expect(utils.getByText('element c')).toBeTruthy()
  })

  it('leaves no slot for renderActions that draws nothing', async () => {
    // Gesture tags count up across mounts.
    const treeOf = (utils: Awaited<ReturnType<typeof render>>) =>
      JSON.stringify(utils.toJSON()).replace(/"handlerTags":\[[^\]]*\]/g, '')
    const without = await render(<InputToolbar text='' attachments={false} />)
    const expected = treeOf(without)
    await without.unmount()
    const utils = await render(<InputToolbar text='' renderActions={() => null} />)
    expect(treeOf(utils)).toBe(expected)
  })
})
