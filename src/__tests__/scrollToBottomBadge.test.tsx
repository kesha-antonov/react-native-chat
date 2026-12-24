import React from 'react'
import { Text } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'

import { ScrollToBottomButton } from '../MessagesContainer/components/ScrollToBottomButton'
import { MessagesContainerProps } from '../MessagesContainer/types'
import { render } from './renderWithGestureRoot'

const Button = ({ count, renderBadge }: {
  count: number
  renderBadge?: MessagesContainerProps['renderScrollToBottomUnreadCount']
}) => {
  const opacity = useSharedValue(1)
  return (
    <ScrollToBottomButton
      isEnabled
      isVisible
      opacity={opacity}
      unreadCount={count}
      onPress={() => {}}
      renderScrollToBottomUnreadCount={renderBadge}
    />
  )
}

describe('the scroll-to-bottom badge', () => {
  it('keeps the built-in counter without a renderer', async () => {
    const { getByText } = await render(<Button count={3} />)
    expect(getByText('3')).toBeTruthy()
  })

  it('draws the app\'s badge and labels the button with it', async () => {
    const renderBadge = jest.fn((count: number) => ({
      content: <Text>{`${count} new`}</Text>,
      accessibilityLabel: `${count} unread messages`,
    }))
    const { getByText, queryByText, getByLabelText } = await render(<Button count={4} renderBadge={renderBadge} />)
    expect(renderBadge).toHaveBeenCalledWith(4)
    expect(getByText('4 new')).toBeTruthy()
    expect(queryByText('4')).toBeNull()
    expect(getByLabelText('4 unread messages')).toBeTruthy()
  })

  it('hides the badge when the renderer returns no content', async () => {
    const { queryByText } = await render(<Button count={2} renderBadge={() => ({ content: null })} />)
    expect(queryByText('2')).toBeNull()
  })
})

describe('the scroll-to-bottom button to a screen reader', () => {
  it('has a name', async () => {
    const { getByRole } = await render(<Button count={0} />)
    expect(getByRole('button', { name: 'Go to bottom' })).toBeTruthy()
  })

  it('says how many messages wait below', async () => {
    const { getByRole } = await render(<Button count={3} />)
    expect(getByRole('button', { name: 'Go to bottom, Unread Messages: 3' })).toBeTruthy()
  })

  it('keeps its name under an app\'s badge that has none', async () => {
    const { getByRole } = await render(<Button count={3} renderBadge={() => ({ content: null })} />)
    expect(getByRole('button', { name: 'Go to bottom' })).toBeTruthy()
  })
})
