import React, { useState } from 'react'
import { View } from 'react-native'
import { fireEvent, render } from '@testing-library/react-native'

import { Chat } from '..'
import { waitForRows } from './waitForRows'

const ME = { _id: 1, name: 'Me' }
const PLACEHOLDER = 'Type a message...'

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

/** An app that keeps the composer's text itself, starting from a saved draft. */
const ControlledChat = ({ onChangeText, onDraftChange }: {
  onChangeText?: (text: string) => void
  onDraftChange?: (draft: string) => void
}) => {
  const [text, setText] = useState('saved draft')
  return (
    <Chat
      messages={[]}
      onSend={() => {}}
      user={ME}
      text={text}
      onDraftChange={onDraftChange}
      textInputProps={{
        onChangeText: value => {
          onChangeText?.(value)
          setText(value)
        },
      }}
    />
  )
}

describe('text the app controls', () => {
  it('is not cleared as the chat opens', async () => {
    const onChangeText = jest.fn()
    const { getByTestId } = await mountChat(<ControlledChat onChangeText={onChangeText} />)

    expect(onChangeText).not.toHaveBeenCalled()
    expect(getByTestId(PLACEHOLDER).props.value).toBe('saved draft')
  })
})

describe('the draft of text the app controls', () => {
  it('is reported when a saved draft is cleared', async () => {
    const onDraftChange = jest.fn()
    const { getByTestId } = await mountChat(<ControlledChat onDraftChange={onDraftChange} />)
    expect(onDraftChange).not.toHaveBeenCalled()

    await fireEvent.changeText(getByTestId(PLACEHOLDER), '')
    expect(onDraftChange.mock.calls).toEqual([['']])
  })

  it('is measured against the text the app last set', async () => {
    const onDraftChange = jest.fn()
    const chat = (text: string) => (
      <Chat messages={[]} onSend={() => {}} user={ME} text={text} onDraftChange={onDraftChange} />
    )
    const { getByTestId, rerender } = await mountChat(chat('first'))
    await rerender(chat('second'))
    expect(onDraftChange).not.toHaveBeenCalled()

    await fireEvent.changeText(getByTestId(PLACEHOLDER), 'first')
    expect(onDraftChange.mock.calls).toEqual([['first']])
  })
})
