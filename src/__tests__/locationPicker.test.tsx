import React from 'react'
import { act } from '@testing-library/react-native'

import { AttachmentMenu, CurrentLocation, getAttachmentTabs } from '..'
import { isAttachmentTabAvailable } from '../attachments/buildMessages'
import { render } from './renderWithGestureRoot'

// expo-location is not installed here, so the Location tab exists only through the app's picker.

const settle = () => act(async () => {
  await new Promise<void>(resolve => setTimeout(resolve, 0))
})

const gate = () => {
  let open: (result: CurrentLocation) => void = () => {}
  const promise = new Promise<CurrentLocation>(resolve => {
    open = resolve
  })
  return { promise, open }
}

describe('the app\'s own location picker', () => {
  it('offers the Location tab without expo-location', () => {
    const location = async (): Promise<CurrentLocation> => ({ status: 'failed' })
    expect(isAttachmentTabAvailable('location')).toBe(false)
    expect(isAttachmentTabAvailable('location', { location })).toBe(true)
    expect(getAttachmentTabs(['location'])).toEqual([])
    expect(getAttachmentTabs(['location'], { location })).toEqual(['location'])
  })

  it('asks once while a request is in flight and shows what it found', async () => {
    const request = gate()
    const location = jest.fn(() => request.promise)
    const menu = (
      <AttachmentMenu visible tabs={['location']} onClose={() => {}} onSend={() => {}} pickers={{ location }} />
    )
    const utils = await render(menu)
    await settle()
    await utils.rerender(menu)
    await settle()

    expect(location).toHaveBeenCalledTimes(1)
    expect(utils.getByText('Locating...')).toBeTruthy()

    await act(async () => {
      request.open({ status: 'located', latitude: 1, longitude: 2, accuracy: 7 })
    })
    await settle()
    expect(utils.getByText('Accurate to 7 m')).toBeTruthy()
  })

  it('shows the denied message from the app\'s picker', async () => {
    const location = jest.fn(async (): Promise<CurrentLocation> => ({ status: 'denied' }))
    const utils = await render(
      <AttachmentMenu visible tabs={['location']} onClose={() => {}} onSend={() => {}} pickers={{ location }} />
    )
    await settle()
    expect(utils.getByText('Location access is off. Turn it on in Settings to send your location.')).toBeTruthy()
  })

  it('ignores a position that arrives after the menu was closed, and asks again on the next open', async () => {
    const first = gate()
    const second = gate()
    const location = jest.fn<Promise<CurrentLocation>, []>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const onSend = jest.fn()
    const menu = (visible: boolean) => (
      <AttachmentMenu visible={visible} tabs={['location']} onClose={() => {}} onSend={onSend} pickers={{ location }} />
    )
    const utils = await render(menu(true))
    await settle()
    expect(location).toHaveBeenCalledTimes(1)

    await utils.rerender(menu(false))
    await settle()
    await act(async () => {
      first.open({ status: 'located', latitude: 1, longitude: 2, accuracy: 7 })
    })
    await settle()

    await utils.rerender(menu(true))
    await settle()
    expect(location).toHaveBeenCalledTimes(2)
    expect(utils.queryByText('Accurate to 7 m')).toBeNull()

    await act(async () => {
      second.open({ status: 'located', latitude: 3, longitude: 4, accuracy: 9 })
    })
    await settle()
    expect(utils.getByText('Accurate to 9 m')).toBeTruthy()
    expect(onSend).not.toHaveBeenCalled()
  })
})
