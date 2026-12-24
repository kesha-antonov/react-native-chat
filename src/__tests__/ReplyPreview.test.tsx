import React from 'react'
import { StyleSheet } from 'react-native'
import { render } from '@testing-library/react-native'

import { ReplyPreview } from '../components/ReplyPreview'
import { ReplyMessage } from '../Models'

const replyMessage: ReplyMessage = {
  _id: 'reply-1',
  text: 'Original message to reply to',
  user: {
    _id: 2,
    name: 'John Doe',
  },
}

it('should render <ReplyPreview /> and compare with snapshot', async () => {
  const { toJSON } = await render(
    <ReplyPreview
      replyMessage={replyMessage}
      onClearReply={() => {}}
    />
  )

  expect(toJSON()).toMatchSnapshot()
})

it('should render <ReplyPreview /> with image and compare with snapshot', async () => {
  const replyWithImage: ReplyMessage = {
    ...replyMessage,
    image: 'https://example.com/image.jpg',
  }

  const { toJSON } = await render(
    <ReplyPreview
      replyMessage={replyWithImage}
      onClearReply={() => {}}
    />
  )

  expect(toJSON()).toMatchSnapshot()
})

// Laid out inside the bar it is no taller than that is by now: measured as the bar set out from nothing,
// it had it open to a few points, measure again, and creep up by a few more.
it('measures its content at its full height, however far the bar is open', async () => {
  const { toJSON } = await render(<ReplyPreview replyMessage={replyMessage} />)
  const bar = toJSON() as unknown as { children: { props: { onLayout?: unknown, style: unknown } }[] }
  const [content] = bar.children
  expect(content.props.onLayout).toBeDefined()
  expect(StyleSheet.flatten(content.props.style as object)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0 })
})
