import React from 'react'
import { fireEvent } from '@testing-library/react-native'

import { IMessage, MediaTransferProps, VideoTransferOverlay } from '..'
import { MediaTransferContext, createMediaTransferController } from '../components/mediaTransfer'
import { render } from './renderWithGestureRoot'

const ME = { _id: 1, name: 'Me' }
const uploading: IMessage = {
  _id: 1,
  text: '',
  createdAt: 0,
  user: ME,
  video: 'file:///a.mp4',
  transfer: { type: 'upload', progress: 0.4 },
}
const waiting: IMessage = { _id: 2, text: '', createdAt: 0, user: ME, video: 'https://example.com/a.mp4', isDownloadRequired: true }

const mount = (message: IMessage, handlers?: MediaTransferProps, label?: string) => {
  const controller = createMediaTransferController(handlers)
  return render(
    <MediaTransferContext.Provider value={controller}>
      <VideoTransferOverlay message={message} accessibilityLabel={label} />
    </MediaTransferContext.Provider>
  ).then(utils => ({ ...utils, controller }))
}

describe('a video\'s transfer button', () => {
  it('cancels an upload through mediaTransfer.onCancel', async () => {
    const onCancel = jest.fn()
    const { getByRole, getByLabelText } = await mount(uploading, { onCancel })

    expect(getByLabelText('cancel upload')).toBeTruthy()
    await fireEvent.press(getByRole('button'))
    expect(onCancel).toHaveBeenCalledWith(uploading)
  })

  it('names a download and its arrow apart', async () => {
    const downloading: IMessage = { ...uploading, transfer: { type: 'download', progress: 0.1 } }
    const cancel = await mount(downloading, { onCancel: jest.fn() })
    expect(cancel.getByLabelText('cancel download')).toBeTruthy()
    await cancel.unmount()

    const onDownload = jest.fn()
    const arrow = await mount(waiting, { onDownload })
    await fireEvent.press(arrow.getByLabelText('download video'))
    expect(onDownload).toHaveBeenCalledWith(waiting)
  })

  it('takes the app\'s label', async () => {
    const { getByLabelText } = await mount(uploading, { onCancel: jest.fn() }, 'Stop sending')
    expect(getByLabelText('Stop sending')).toBeTruthy()
  })

  it('is not a button without its handler, and lets the tap through to the video', async () => {
    const { queryByRole, toJSON } = await mount(uploading, { onDownload: jest.fn() })

    expect(queryByRole('button')).toBeNull()
    expect(JSON.stringify(toJSON())).toContain('"pointerEvents":"none"')
  })

  it('becomes a button when the app starts handling the action', async () => {
    const { queryByRole, getByRole, controller } = await mount(waiting)
    expect(queryByRole('button')).toBeNull()

    const onDownload = jest.fn()
    await React.act(async () => {
      controller.set({ onDownload })
    })
    await fireEvent.press(getByRole('button'))
    expect(onDownload).toHaveBeenCalledWith(waiting)
  })
})
