import React from 'react'
import { I18nManager } from 'react-native'
import { render } from '@testing-library/react-native'

import { MessageLocation } from '../MessageLocation'

const message = {
  _id: 1,
  text: '',
  createdAt: new Date(2026, 0, 1),
  user: { _id: 2 },
  location: { latitude: 37.78825, longitude: -122.4324 },
}

describe('the coordinates of a location', () => {
  afterEach(() => jest.restoreAllMocks())

  it('are plain text in a chat that reads left-to-right', async () => {
    const { getByText } = await render(<MessageLocation currentMessage={message} />)
    expect(getByText('37.78825, -122.43240')).toBeTruthy()
  })

  // They have no letters to go by, so a right-to-left text showed them as "122.43240- ,37.78825".
  it('are kept in their own order in one that reads right-to-left', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true)
    const { getByText } = await render(<MessageLocation currentMessage={message} />)
    expect(getByText('\u206637.78825, -122.43240\u2069')).toBeTruthy()
  })
})
