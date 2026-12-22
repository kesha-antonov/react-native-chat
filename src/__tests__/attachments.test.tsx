import React from 'react'
import { Linking, View } from 'react-native'
import { act, fireEvent, render } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { Chat, CurrentLocation, IMessage, MessageFile, buildAttachmentMessages, formatFileSize, getAttachmentTabs } from '..'
import { resolveAttachmentMessages } from '../attachments/buildMessages'
import { MediaTransferContext, createMediaTransferController } from '../components/mediaTransfer'
import { fileExtension } from '../MessageFile'
import { resetOptionalModules } from '../optional'
import { sanitizeMessages } from '../sanitizeMessage'
import { waitForRows } from './waitForRows'

const mockGetDocumentAsync = jest.fn()
const mockShareAsync = jest.fn(() => Promise.resolve())
const mockCurrentPosition = jest.fn()

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: (...args: unknown[]) => mockGetDocumentAsync(...args),
}), { virtual: true })
jest.mock('expo-location', () => ({
  getCurrentPositionAsync: (...args: unknown[]) => mockCurrentPosition(...args),
  requestForegroundPermissionsAsync: () => Promise.resolve({ status: 'granted' }),
  Accuracy: { Balanced: 3 },
}), { virtual: true })
jest.mock('expo-sharing', () => ({
  shareAsync: (...args: unknown[]) => mockShareAsync(...(args as [])),
}), { virtual: true })

// The paperclip is a gesture-handler BaseButton, which `fireEvent.press` cannot drive.
jest.mock('../components/TouchableOpacity', () => {
  const { Pressable } = jest.requireActual('react-native')
  const { createElement } = jest.requireActual('react')
  return {
    TouchableOpacity: ({ children, ...rest }: { children: React.ReactNode }) => createElement(Pressable, rest, children),
  }
})

const ME = { _id: 1, name: 'Me' }
const PDF = { uri: 'file:///tmp/report.pdf', name: 'Quarterly report.pdf', size: 13264, mimeType: 'application/pdf' }

beforeEach(() => {
  resetOptionalModules()
})

describe('attachment messages', () => {
  it('builds one message per pick, newest first, with the caption on the first pick', () => {
    const messages = buildAttachmentMessages([
      { type: 'image', uri: 'file:///a.jpg' },
      { type: 'video', uri: 'file:///b.mov', duration: 4 },
      { type: 'file', ...PDF },
      { type: 'location', latitude: 51.5, longitude: -0.12 },
    ], '  Look  ')

    expect(messages).toEqual([
      { text: '', location: { latitude: 51.5, longitude: -0.12 } },
      { text: '', file: PDF },
      { text: '', video: 'file:///b.mov', duration: 4 },
      { text: 'Look', image: 'file:///a.jpg' },
    ])
  })

  it('lets onPick replace the messages, send none, or fall back to the default', async () => {
    const picks = [{ type: 'image' as const, uri: 'file:///a.jpg' }]

    const uploaded = await resolveAttachmentMessages(picks, '', () => [{ text: '', image: 'https://cdn/a.jpg' }])
    expect(uploaded).toEqual([{ text: '', image: 'https://cdn/a.jpg' }])

    expect(await resolveAttachmentMessages(picks, '', () => null)).toEqual([])
    expect(await resolveAttachmentMessages(picks, 'hi', async () => undefined)).toEqual([{ text: 'hi', image: 'file:///a.jpg' }])
  })

  it('offers only the tabs whose peer is installed', () => {
    // Neither expo-media-library nor expo-image-picker is installed here.
    expect(getAttachmentTabs()).toEqual(['file', 'location'])
    expect(getAttachmentTabs(['location', 'file'])).toEqual(['location', 'file'])
  })

  it('offers a tab whose peer is missing when the app gives its own picker', () => {
    const pick = async () => []
    expect(getAttachmentTabs(['gallery', 'camera', 'file'])).toEqual(['file'])
    expect(getAttachmentTabs(['gallery', 'camera', 'file'], { gallery: pick, camera: pick })).toEqual(['gallery', 'camera', 'file'])
    // Without the grid the Gallery tab is the system picker, so the app's own one keeps it
    expect(getAttachmentTabs(['gallery', 'file'], { gallery: pick }, false)).toEqual(['gallery', 'file'])
  })
})

// The built-in menu mounts on its first open and opens on the frame after.
const openMenu = async (button: Parameters<typeof fireEvent.press>[0]) => {
  await fireEvent.press(button)
  await act(async () => {
    await new Promise(resolve => requestAnimationFrame(() => resolve(undefined)))
  })
}

describe('the paperclip', () => {
  const messages: IMessage[] = [{ _id: 1, text: 'hi', createdAt: 0, user: { _id: 2, name: 'Bot' } }]
  const mountChat = async (ui: React.ReactElement) => {
    jest
      .spyOn(View.prototype as unknown as { measureInWindow: unknown }, 'measureInWindow' as never)
      .mockImplementation(((callback: (x: number, y: number) => void) => callback(0, 0)) as never)
    const utils = await render(ui)
    await fireEvent(utils.getByTestId('GC_WRAPPER'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
    })
    await waitForRows()
    return utils
  }

  it('opens the attachment menu by default, and File sends a file message', async () => {
    mockGetDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ ...PDF }] })
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} />)

    await openMenu(utils.getByLabelText('Attach'))
    expect(utils.queryByLabelText('Gallery')).toBeNull()
    expect(utils.getByLabelText('Location')).toBeTruthy()

    await fireEvent.press(utils.getByLabelText('File'))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(mockGetDocumentAsync).toHaveBeenCalledWith({ multiple: true, copyToCacheDirectory: true })
    expect(onSend).toHaveBeenCalledTimes(1)
    const [[sent]] = onSend.mock.calls
    expect(sent[0]).toMatchObject({ file: PDF, user: ME })
  })

  it('uses the app\'s own file picker instead of expo-document-picker', async () => {
    mockGetDocumentAsync.mockClear()
    const file = jest.fn(async () => [{ type: 'file' as const, ...PDF }])
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} attachments={{ pickers: { file } }} />)

    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('File'))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(file).toHaveBeenCalledTimes(1)
    expect(mockGetDocumentAsync).not.toHaveBeenCalled()
    const [[sent]] = onSend.mock.calls
    expect(sent[0]).toMatchObject({ file: PDF, user: ME })
  })

  // The picker opens over the sheet. Closing the sheet first raced its Modal's dismissal on
  // iOS, so the picker never appeared and File just closed the sheet.
  it('opens the file picker while the sheet is still up, and keeps the sheet on cancel', async () => {
    let isSheetUpWhenPicking = false
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} />)
    mockGetDocumentAsync.mockImplementation(async () => {
      isSheetUpWhenPicking = utils.queryByLabelText('Location') != null
      return { canceled: true, assets: null }
    })

    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('File'))
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(isSheetUpWhenPicking).toBe(true)
    expect(onSend).not.toHaveBeenCalled()
    expect(utils.getByLabelText('Location')).toBeTruthy()
  })

  it('sends the current location from the Location tab', async () => {
    mockCurrentPosition.mockResolvedValue({ coords: { latitude: 51.5, longitude: -0.12, accuracy: 12 } })
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} />)

    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('Location'))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(utils.getByText('Accurate to 12 m')).toBeTruthy()

    await fireEvent.press(utils.getByLabelText('Send My Current Location'))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(onSend.mock.calls[0][0][0]).toMatchObject({ location: { latitude: 51.5, longitude: -0.12 } })
  })

  it('finds the position with the app\'s own location picker instead of expo-location', async () => {
    mockCurrentPosition.mockClear()
    const location = jest.fn(async () => ({ status: 'located' as const, latitude: 48.85, longitude: 2.35, accuracy: 5 }))
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} attachments={{ pickers: { location } }} />)

    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('Location'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(location).toHaveBeenCalledTimes(1)
    expect(mockCurrentPosition).not.toHaveBeenCalled()
    expect(utils.getByText('Accurate to 5 m')).toBeTruthy()

    await fireEvent.press(utils.getByLabelText('Send My Current Location'))
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(onSend.mock.calls[0][0][0]).toMatchObject({ location: { latitude: 48.85, longitude: 2.35 } })
  })

  it('says when the position could not be found, and tries again on a tap', async () => {
    const location = jest.fn<Promise<CurrentLocation>, []>()
      .mockResolvedValueOnce({ status: 'failed' })
      .mockResolvedValueOnce({ status: 'located', latitude: 1, longitude: 2, accuracy: 30 })
    const onSend = jest.fn()
    const utils = await mountChat(<Chat messages={messages} onSend={onSend} user={ME} attachments={{ pickers: { location } }} />)

    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('Location'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(utils.getByText('Could not find your location. Try again.')).toBeTruthy()

    await fireEvent.press(utils.getByLabelText('Send My Current Location'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    expect(location).toHaveBeenCalledTimes(2)
    expect(onSend).not.toHaveBeenCalled()
    expect(utils.getByText('Accurate to 30 m')).toBeTruthy()
  })

  it('sends a file picked while a message is being edited, and keeps the edit open', async () => {
    mockGetDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ ...PDF }] })
    const onSend = jest.fn()
    const onEditMessage = jest.fn()
    const mine: IMessage[] = [{ _id: 1, text: 'typo', createdAt: 0, user: ME }]
    const utils = await mountChat(<Chat messages={mine} onSend={onSend} user={ME} onEditMessage={onEditMessage} />)
    await act(() => {
      fireGestureHandler(getByGestureTestId('message-long-press'), [
        { state: State.BEGAN },
        { state: State.ACTIVE },
        { state: State.END },
      ])
    })
    await fireEvent.press(utils.getByText('Edit'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50))
    })
    expect(utils.getByText('Editing')).toBeTruthy()

    // The paperclip shows once the field is empty.
    await fireEvent.changeText(utils.getByDisplayValue('typo'), '')
    await openMenu(utils.getByLabelText('Attach'))
    await fireEvent.press(utils.getByLabelText('File'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend.mock.calls[0][0][0]).toMatchObject({ file: PDF, user: ME })
    expect(onEditMessage).not.toHaveBeenCalled()
    expect(utils.getByText('Editing')).toBeTruthy()
  })

  it('hides with attachments={false}, and legacy actions still win', async () => {
    const hidden = await mountChat(<Chat messages={messages} onSend={() => {}} user={ME} attachments={false} />)
    expect(hidden.queryByLabelText('Attach')).toBeNull()
    await hidden.unmount()

    const action = jest.fn()
    const legacy = await mountChat(<Chat messages={messages} onSend={() => {}} user={ME} actions={[{ title: 'Mine', action }]} />)
    await openMenu(legacy.getByLabelText('Attach'))
    expect(legacy.queryByLabelText('Location')).toBeNull()
    expect(legacy.getByText('Mine')).toBeTruthy()
  })
})

describe('file bubble', () => {
  it('formats sizes and extensions', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(13264)).toBe('13 KB')
    expect(formatFileSize(1_300_000)).toBe('1.2 MB')
    expect(formatFileSize(undefined)).toBe('')
    expect(fileExtension('Quarterly report.pdf')).toBe('PDF')
    expect(fileExtension('archive.tar.gz')).toBe('GZ')
    expect(fileExtension('README')).toBe('')
  })

  const message: IMessage = { _id: 1, text: '', createdAt: 0, user: ME, file: PDF }

  it('shows the name, size and extension, and shares the file on tap', async () => {
    const { getByText, getByRole } = await render(<MessageFile currentMessage={message} position='left' />)
    expect(getByText('Quarterly report.pdf')).toBeTruthy()
    expect(getByText('13 KB')).toBeTruthy()
    expect(getByText('PDF')).toBeTruthy()

    await fireEvent.press(getByRole('button'))
    expect(mockShareAsync).toHaveBeenCalledWith(PDF.uri, { mimeType: PDF.mimeType, dialogTitle: PDF.name })
  })

  it('does not share or open a file whose uri is not a file or web address', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true)
    jest.spyOn(console, 'log').mockImplementation(() => {})
    const hostile: IMessage = { ...message, file: { ...PDF, uri: 'intent://x#Intent;package=com.example;end' } }
    const { getByRole } = await render(<MessageFile currentMessage={hostile} position='left' />)
    await fireEvent.press(getByRole('button'))
    expect(mockShareAsync).not.toHaveBeenCalled()
    expect(openURL).not.toHaveBeenCalled()
  })

  it('hands the tap to onPress when given', async () => {
    const onPress = jest.fn()
    const openURL = jest.spyOn(Linking, 'openURL')
    const { getByRole } = await render(<MessageFile currentMessage={message} onPress={onPress} />)
    await fireEvent.press(getByRole('button'))
    expect(onPress).toHaveBeenCalledWith(PDF)
    expect(openURL).not.toHaveBeenCalled()
  })

  it('shows a file that has no uri yet, and does nothing on a tap', async () => {
    const openURL = jest.spyOn(Linking, 'openURL')
    const pending: IMessage = { ...message, file: { name: PDF.name, size: PDF.size } }
    const { getByText, getByLabelText, queryByRole } = await render(<MessageFile currentMessage={pending} position='left' />)
    expect(getByText('Quarterly report.pdf')).toBeTruthy()
    expect(getByText('13 KB')).toBeTruthy()
    expect(queryByRole('button')).toBeNull()

    await fireEvent.press(getByLabelText('Quarterly report.pdf, 13 KB'))
    expect(mockShareAsync).not.toHaveBeenCalled()
    expect(openURL).not.toHaveBeenCalled()
  })

  it('keeps a file without a uri a button while it waits for its download', async () => {
    const onDownload = jest.fn()
    const pending: IMessage = { ...message, isDownloadRequired: true, file: { name: PDF.name, size: PDF.size } }
    const controller = createMediaTransferController({ onDownload })
    const { getByRole } = await render(
      <MediaTransferContext.Provider value={controller}>
        <MessageFile currentMessage={pending} position='left' />
      </MediaTransferContext.Provider>
    )
    await fireEvent.press(getByRole('button'))
    expect(onDownload).toHaveBeenCalledWith(pending)
  })

  it('keeps a file without a uri through the message clean-up, and drops a uri that is not text', () => {
    const [kept] = sanitizeMessages([{ ...message, file: { name: 'a.pdf', size: 10 } }])
    expect(kept.file).toEqual({ name: 'a.pdf', size: 10 })

    jest.spyOn(console, 'warn').mockImplementation(() => {})
    const [cleaned] = sanitizeMessages([{ ...message, file: { name: 'a.pdf', uri: 42 } } as unknown as IMessage])
    expect(cleaned.file).toMatchObject({ name: 'a.pdf', uri: undefined })
  })

  it('is drawn by the bubble for IMessage.file', async () => {
    const { Bubble } = jest.requireActual('..')
    const { getByText } = await render(<Bubble currentMessage={message} position='right' user={ME} />)
    expect(getByText('Quarterly report.pdf')).toBeTruthy()
  })
})
