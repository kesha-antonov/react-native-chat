import React from 'react'
import { render } from '@testing-library/react-native'

import { ChatAvatar } from '..'

it('should render <ChatAvatar /> and compare with snapshot', async () => {
  const { toJSON } = await render(<ChatAvatar />)

  expect(toJSON()).toMatchSnapshot()
})

it.each([
  ['John Smith', 'JS'],
  ['john', 'J'],
  ['  John   Smith ', 'JS'],
  ['\u{1F600} Smith', '\u{1F600}S'],
  ['\u{1F468}\u200D\u{1F469}\u200D\u{1F467} Family', '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}F'],
  ['\u{1F1EB}\u{1F1F7} Paris', '\u{1F1EB}\u{1F1F7}P'],
  ['\u{1F44D}\u{1F3FD}', '\u{1F44D}\u{1F3FD}'],
])('draws whole characters as the initials of %j', async (name, initials) => {
  const { getByText } = await render(<ChatAvatar user={{ _id: 1, name }} />)
  expect(getByText(initials)).toBeTruthy()
})
