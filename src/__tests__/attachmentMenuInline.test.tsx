import React from 'react'
import { BackHandler, View } from 'react-native'
import { fireEvent, waitFor } from '@testing-library/react-native'

import { AttachmentMenu } from '..'
import { render } from './renderWithGestureRoot'

describe('the inline attachment menu', () => {
  it('renders in place of a native modal and closes on Android Back', async () => {
    let onBack: (() => boolean | null | undefined) | undefined
    const remove = jest.fn()
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      onBack = handler
      return { remove }
    })
    const onClose = jest.fn()
    const file = jest.fn(async () => [])
    const utils = await render(
      <AttachmentMenu inline visible tabs={['file']} pickers={{ file }} onClose={onClose} onSend={() => {}} />
    )

    expect(utils.getByLabelText('File')).toBeTruthy()
    expect(utils.queryByTestId('modal')).toBeNull()
    expect(onBack).toBeDefined()

    expect(onBack?.()).toBe(true)
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('closes before running an extra action without picking or sending a file', async () => {
    const calls: string[] = []
    const file = jest.fn(async () => [])
    const onSend = jest.fn()
    const utils = await render(
      <AttachmentMenu
        visible
        tabs={['file']}
        pickers={{ file }}
        onClose={() => calls.push('close')}
        onSend={onSend}
        extraAction={{
          label: 'Poll',
          renderIcon: () => <View testID='poll-icon' />,
          onPress: () => calls.push('poll'),
        }}
      />
    )
    expect(utils.getByLabelText('File')).toBeTruthy()
    expect(utils.getByTestId('poll-icon')).toBeTruthy()
    await fireEvent.press(utils.getByRole('button', { name: 'Poll' }))
    await waitFor(() => expect(calls).toEqual(['close', 'poll']))
    expect(file).not.toHaveBeenCalled()
    expect(onSend).not.toHaveBeenCalled()
  })

  it('leaves Android Back alone when not inline', async () => {
    const addEventListener = jest.spyOn(BackHandler, 'addEventListener')
    const file = jest.fn(async () => [])
    const utils = await render(
      <AttachmentMenu visible tabs={['file']} pickers={{ file }} onClose={() => {}} onSend={() => {}} />
    )
    expect(utils.getByTestId('modal')).toBeTruthy()
    expect(addEventListener).not.toHaveBeenCalled()
  })
})
