import React from 'react'
import { act, fireEvent } from '@testing-library/react-native'

import { IMessage } from '..'
import { QuickReplies } from '../QuickReplies'
import { render } from './renderWithGestureRoot'

// The library's touchable is a gesture-handler button, which a press event cannot drive.
jest.mock('../components/TouchableOpacity', () => {
  const { Pressable } = jest.requireActual('react-native')
  const { createElement } = jest.requireActual('react')
  return {
    TouchableOpacity: ({ children, ...rest }: { children: React.ReactNode }) => createElement(Pressable, rest, children),
  }
})

const QUESTION: IMessage = {
  _id: 'question',
  text: 'What do you take?',
  createdAt: new Date(2026, 0, 1),
  user: { _id: 2, name: 'Bot' },
  quickReplies: {
    type: 'checkbox',
    values: [
      { title: 'Tea', value: 'tea' },
      { title: 'Coffee', value: 'coffee' },
      { title: 'Milk', value: 'milk' },
    ],
  },
}

const renderQuestion = async () => {
  const onQuickReply = jest.fn()
  const { getByText } = await render(<QuickReplies currentMessage={QUESTION} onQuickReply={onQuickReply} />)
  return {
    press: (title: string) => fireEvent.press(getByText(title)),
    /** Taps handled in one go once JavaScript is free again: nothing renders between them. */
    pressAtOnce: async (...titles: string[]) => {
      const buttons = titles.map(title => getByText(title).parent!)
      await act(async () => {
        buttons.forEach(button => button.props.onClick({ nativeEvent: {} }))
      })
    },
    answers: () => onQuickReply.mock.calls.map(([replies]) => replies.map(({ value }: { value: string }) => value)),
  }
}

it('sends every choice made, and none taken back', async () => {
  const { press, answers } = await renderQuestion()
  await press('Tea')
  await press('Coffee')
  await press('Tea')
  await press('Milk')
  await press('Send')

  expect(answers()).toEqual([['coffee', 'milk']])
})

it('keeps both of two choices made at once', async () => {
  const { press, pressAtOnce, answers } = await renderQuestion()
  await pressAtOnce('Tea', 'Coffee')
  await press('Send')

  expect(answers()).toEqual([['tea', 'coffee']])
})

it('sends the choice made right before the press on Send', async () => {
  const { press, pressAtOnce, answers } = await renderQuestion()
  await press('Tea')
  await pressAtOnce('Milk', 'Send')

  expect(answers()).toEqual([['tea', 'milk']])
})

it('sends nothing when the only choice was taken back right before', async () => {
  const { press, pressAtOnce, answers } = await renderQuestion()
  await press('Tea')
  await pressAtOnce('Tea', 'Send')

  expect(answers()).toEqual([])
})
