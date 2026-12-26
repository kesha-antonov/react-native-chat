import React from 'react'
import { Platform } from 'react-native'
import { fireEvent } from '@testing-library/react-native'

import { Chat, IMessage } from '..'
import { render } from './renderWithGestureRoot'
import { waitForRows } from './waitForRows'

const ME = { _id: 1, name: 'Me' }
const ALICE = { _id: 2, name: 'Alice' }
const message = (id: number, user: IMessage['user'], extra: Partial<IMessage> = {}): IMessage => ({
  _id: id,
  text: `message ${id}`,
  user,
  createdAt: new Date(2024, 0, 1, 12, id).getTime(),
  ...extra,
})

const renderChat = async (messages: IMessage[], locale?: string) => {
  const utils = await render(<Chat messages={messages} onSend={() => {}} user={ME} locale={locale} />)
  await fireEvent(utils.getByTestId('GC_WRAPPER'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  })
  await waitForRows()
  return utils
}

describe('what a screen reader hears', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('names a photo in the chat\'s language', async () => {
    const { getByLabelText } = await renderChat([message(1, ALICE, { text: '', image: 'file://photo.png' })], 'es')
    expect(getByLabelText('Foto')).toBeTruthy()
  })

  it('says who wrote a message and how far it got, on the web', async () => {
    jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
    const { getByLabelText } = await renderChat([
      message(4, ME, { isFailed: true }),
      message(3, ME, { sent: true, received: true }),
      message(2, ME, { sent: true }),
      message(1, ALICE),
    ])
    for (const label of ['Alice', 'You, Sent', 'You, Read', 'You, Not sent'])
      expect(getByLabelText(label)).toBeTruthy()
  })

  it('leaves the bubble without a label off the web, where one would hide its content', async () => {
    const { queryByLabelText } = await renderChat([message(1, ALICE)])
    expect(queryByLabelText('Alice')).toBeNull()
  })
})
