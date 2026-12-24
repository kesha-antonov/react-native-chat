import React from 'react'
import { Text } from 'react-native'

import { InputToolbar } from '..'
import { render } from './renderWithGestureRoot'

const renderToolbar = (props: Partial<React.ComponentProps<typeof InputToolbar>>) =>
  render(<InputToolbar renderActions={() => <Text>attach</Text>} {...props} />)

/** Whether a touch on the paperclip gets through. */
const isAttachEnabled = async (props: Partial<React.ComponentProps<typeof InputToolbar>>) => {
  const { getByText } = await renderToolbar(props)
  for (let element = getByText('attach').parent; element; element = element.parent)
    if (element.props.pointerEvents === 'none')
      return false
  return true
}

describe('isAttachButtonAlwaysVisible', () => {
  it('is off by default: the paperclip steps aside while there is text', async () => {
    expect(await isAttachEnabled({ text: '' })).toBe(true)
    expect(await isAttachEnabled({ text: 'hello' })).toBe(false)
  })

  it('keeps the paperclip while there is text', async () => {
    expect(await isAttachEnabled({ text: 'hello', isAttachButtonAlwaysVisible: true })).toBe(true)
  })
})
