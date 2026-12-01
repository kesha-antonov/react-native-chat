import React from 'react'
import { render } from '@testing-library/react-native'

import { Time } from '..'
import { formatMessageTime } from '../Time'
import { DEFAULT_TEST_MESSAGE } from './data'

describe('Time', () => {
  it('should not render <Time /> and compare with snapshot', async () => {
    const { toJSON } = await render(<Time />)

    expect(toJSON()).toMatchSnapshot()
  })

  it('should render <Time /> and compare with snapshot', async () => {
    const { toJSON } = await render(
      <Time
        currentMessage={{
          ...DEFAULT_TEST_MESSAGE,
          createdAt: new Date(2022, 3, 17, 10, 5, 2),
        }}
      />
    )

    expect(toJSON()).toMatchSnapshot()
  })

  it('keeps the time a message was sent at once it is edited', () => {
    const message = {
      ...DEFAULT_TEST_MESSAGE,
      createdAt: new Date(2022, 3, 17, 10, 5, 2),
      editedAt: new Date(2022, 3, 17, 18, 40, 0),
    }

    expect(formatMessageTime(message, 'en', 'HH:mm', 'edited')).toBe('edited 10:05')
  })
})
