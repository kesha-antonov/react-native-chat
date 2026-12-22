import React from 'react'
import { act, render } from '@testing-library/react-native'

import { Chat, IMessage } from '..'
import { waitForRows } from './waitForRows'

const message = (id: number, text = `text ${id}`): IMessage => ({
  _id: id,
  text,
  createdAt: new Date(2026, 0, 1, 10, id),
  user: { _id: 2, name: 'Ann' },
})

const chat = (messages: IMessage[]) => <Chat messages={messages} user={{ _id: 1 }} onSend={() => {}} />

describe('an app that changes its own array and hands over a copy', () => {
  it('shows a message added to it', async () => {
    const own = [message(2), message(1)]
    const { rerender, findByText } = await render(chat(own))
    await waitForRows()
    own.unshift(message(3))
    await rerender(chat([...own]))
    await act(async () => {})
    expect(await findByText(/text 3/)).toBeTruthy()
  })

  it('shows a message replaced in it', async () => {
    const own = [message(2), message(1)]
    const { rerender, findByText } = await render(chat(own))
    await waitForRows()
    own[0] = message(2, 'edited')
    await rerender(chat([...own]))
    expect(await findByText(/edited/)).toBeTruthy()
  })
})
