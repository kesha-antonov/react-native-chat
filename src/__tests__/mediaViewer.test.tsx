import React from 'react'
import { Dimensions, FlatList, I18nManager, Image, Text, Platform } from 'react-native'
import { act, fireEvent, render as renderBase } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { Chat, MediaViewer, MediaViewerPageProps, MessageImage } from '..'
import { createMediaGallery } from '../components/mediaViewer/gallery'
import { clearImageSizes, getImageSize, IMAGE_SIZE_CACHE_LIMIT, rememberImageSize } from '../components/mediaViewer/imageSizeCache'
import { IMessage } from '../Models'
import { render } from './renderWithGestureRoot'
import { waitForRows } from './waitForRows'

const USER = { _id: 2, name: 'Alice' }
const message = (id: number, image?: string): IMessage =>
  ({ _id: id, text: '', createdAt: new Date(2024, 0, 1, 12, id), user: USER, image })

describe('media gallery', () => {
  // `Chat` holds its messages newest first; the viewer pages oldest first, as Telegram's does.
  const messages = [message(5, 'e'), message(4), message(3, 'c'), message(2, 'b'), message(1)]

  it('lists the photo messages oldest first', () => {
    const gallery = createMediaGallery()
    gallery.setMessages(messages)
    expect(gallery.getItems().map(item => item._id)).toEqual([2, 3, 5])
  })

  it('opens and closes on a message', () => {
    const gallery = createMediaGallery()
    const listener = jest.fn()
    gallery.openId.subscribe(listener)
    gallery.open(3)
    expect(gallery.openId.get()).toBe(3)
    gallery.close()
    expect(gallery.openId.get()).toBeNull()
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

const tapPhoto = () => act(() => {
  fireGestureHandler(getByGestureTestId('message-image-touchable'), [
    { state: State.BEGAN, pointerInside: true },
    { state: State.ACTIVE, pointerInside: true },
    { state: State.END, pointerInside: true },
  ])
})

const isViewerOpen = (tree: unknown) => JSON.stringify(tree).includes('OverKeyboardView')

describe('image size cache', () => {
  beforeEach(() => clearImageSizes())

  it('drops the size used longest ago once it is full, not the one stored first', () => {
    for (let i = 0; i < IMAGE_SIZE_CACHE_LIMIT; i++)
      rememberImageSize(`photo-${i}`, { width: i + 1, height: 1 })
    // Shown again: the oldest entry becomes the newest.
    rememberImageSize('photo-0', { width: 1, height: 1 })
    rememberImageSize('one-more', { width: 5, height: 5 })

    expect(getImageSize('photo-0')).toEqual({ width: 1, height: 1 })
    expect(getImageSize('photo-1')).toBeUndefined()
    expect(getImageSize('photo-2')).toEqual({ width: 3, height: 1 })
    expect(getImageSize('one-more')).toEqual({ width: 5, height: 5 })
  })
})

describe('MessageImage', () => {
  const photo = message(1, 'file:///photo.png')

  it('fills its frame unless imageProps asks for another resizeMode', async () => {
    const { getByTestId, rerender } = await render(<MessageImage currentMessage={photo} />)
    expect(getByTestId('message-image').props.resizeMode).toBe('cover')

    await rerender(<MessageImage currentMessage={photo} imageProps={{ resizeMode: 'contain' }} />)
    expect(getByTestId('message-image').props.resizeMode).toBe('contain')
  })

  it('opens the viewer on a tap', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation(() => {})
    const { toJSON } = await render(<MessageImage currentMessage={photo} />)
    await tapPhoto()
    expect(isViewerOpen(toJSON())).toBe(true)
  })

  it('hands the tap to onPressImage instead of opening the viewer', async () => {
    const onPressImage = jest.fn()
    const { toJSON } = await render(<MessageImage currentMessage={photo} onPressImage={onPressImage} />)
    await tapPhoto()
    expect(onPressImage).toHaveBeenCalledTimes(1)
    expect(onPressImage).toHaveBeenCalledWith(photo)
    expect(isViewerOpen(toJSON())).toBe(false)
  })
})

describe('MediaViewer', () => {
  const photos = [message(1, 'file:///a.png'), message(2, 'file:///b.png')]

  beforeEach(() => clearImageSizes())

  it('fits the photo to the window once its size is known', async () => {
    jest.spyOn(Image, 'getSize').mockImplementation((_uri, onSize) => onSize?.(1500, 1000))
    const { width } = Dimensions.get('window')
    const { getByTestId } = await render(
      <MediaViewer items={photos} initialIndex={0} imageProps={{ testID: 'viewer-photo' }} onClose={() => {}} />
    )
    const image = getByTestId('viewer-photo')
    expect(image.props.source).toEqual({ uri: 'file:///a.png' })
    expect(image.props.style).toEqual({ width, height: width / 1.5 })
  })

  it('draws renderPage in a window-sized box and keeps its own bars', async () => {
    const { width, height } = Dimensions.get('window')
    const renderPage = jest.fn((page: MediaViewerPageProps) => <Text testID='custom-page'>{`custom ${page.message._id}`}</Text>)
    const { getByText, getByTestId, toJSON } = await render(
      <MediaViewer items={photos} initialIndex={0} renderPage={renderPage} onClose={() => {}} />
    )

    expect(getByText('custom 1')).toBeTruthy()
    expect(getByText('1 of 2')).toBeTruthy()
    expect(JSON.stringify(toJSON())).not.toContain('"type":"Image"')
    expect(renderPage.mock.calls[0][0]).toMatchObject({ message: photos[0], index: 0, width, height })
    expect(getByTestId('custom-page').parent?.props.style).toEqual({ width, height })
  })

  it('stops paging while a custom page reports it is zoomed', async () => {
    let page: MediaViewerPageProps | undefined
    const { getByTestId } = await render(
      <MediaViewer
        items={photos}
        initialIndex={0}
        renderPage={props => {
          if (props.index === 0)
            page = props
          return <Text>page</Text>
        }}
        onClose={() => {}}
      />
    )
    expect(getByTestId('media-viewer-pager').props.scrollEnabled).toBe(true)

    await act(() => page?.onZoomStateChange(0, true))
    expect(getByTestId('media-viewer-pager').props.scrollEnabled).toBe(false)

    await act(() => page?.onZoomStateChange(0, false))
    expect(getByTestId('media-viewer-pager').props.scrollEnabled).toBe(true)
  })
})

describe('MediaViewer paging', () => {
  const photos = [message(1, 'file:///a.png'), message(2, 'file:///b.png'), message(3, 'file:///c.png')]
  const PAGE_GAP = 15
  const isRTL = I18nManager.isRTL
  const window = Dimensions.get('window')

  beforeEach(() => {
    jest.spyOn(Image, 'getSize').mockImplementation(() => {})
  })

  afterEach(async () => {
    I18nManager.isRTL = isRTL
    await act(() => Dimensions.set({ window }))
  })

  const scrollEvent = (x: number, pageWidth: number) => ({
    nativeEvent: {
      contentOffset: { x, y: 0 },
      contentSize: { width: photos.length * pageWidth, height: 1 },
      layoutMeasurement: { width: pageWidth, height: 1 },
    },
  })

  it.each([
    ['left to right', false, [0, 1, 2]],
    // Both platforms report the offset from the left edge, where the last page is.
    ['right to left', true, [2, 1, 0]],
  ])('counts the page it settled on, %s', async (_name, rtl, pages) => {
    I18nManager.isRTL = rtl
    const pageWidth = window.width + PAGE_GAP
    const { getByTestId, getByText } = await render(<MediaViewer items={photos} initialIndex={1} onClose={() => {}} />)

    for (const [index, page] of pages.entries()) {
      await fireEvent(getByTestId('media-viewer-pager'), 'momentumScrollEnd', scrollEvent(page * pageWidth, pageWidth))
      expect(getByText(`${index + 1} of 3`)).toBeTruthy()
    }
  })

  it('follows the scroll itself on web, where no momentum event comes', async () => {
    const { OS } = Platform
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' })
    try {
      const pageWidth = window.width + PAGE_GAP
      const { getByTestId, getByText } = await render(<MediaViewer items={photos} initialIndex={0} onClose={() => {}} />)
      await fireEvent(getByTestId('media-viewer-pager'), 'scroll', scrollEvent(pageWidth, pageWidth))
      expect(getByText('2 of 3')).toBeTruthy()
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: OS })
    }
  })

  it('opens where there is no resolveAssetSource, as on web', async () => {
    const { resolveAssetSource } = Image
    Object.assign(Image, { resolveAssetSource: undefined })
    try {
      const { getByText } = await render(<MediaViewer items={photos} initialIndex={0} onClose={() => {}} />)
      expect(getByText('1 of 3')).toBeTruthy()
    } finally {
      Object.assign(Image, { resolveAssetSource })
    }
  })

  it('stays on its photo when the window changes size', async () => {
    const scrollToOffset = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {})
    const { getByTestId, getByText } = await render(<MediaViewer items={photos} initialIndex={2} onClose={() => {}} />)
    const pager = getByTestId('media-viewer-pager')
    await fireEvent(pager, 'contentSizeChange', 3 * (window.width + PAGE_GAP), window.height)
    expect(scrollToOffset).not.toHaveBeenCalled()

    await act(() => Dimensions.set({ window: { ...window, width: window.height, height: window.width } }))
    await fireEvent(pager, 'contentSizeChange', 3 * (window.height + PAGE_GAP), window.width)

    expect(scrollToOffset).toHaveBeenCalledTimes(1)
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 2 * (window.height + PAGE_GAP), animated: false })
    expect(getByText('3 of 3')).toBeTruthy()
  })
})

describe('Chat photo viewer', () => {
  const messages = [message(2, 'file:///b.png'), message(1, 'file:///a.png')]

  it('calls onPressImage with the message and leaves the viewer closed', async () => {
    const onPressImage = jest.fn()
    const { toJSON } = await renderBase(
      <Chat messages={[messages[0]]} user={{ _id: 1 }} onSend={() => {}} onPressImage={onPressImage} />
    )
    await waitForRows()
    await tapPhoto()

    expect(onPressImage).toHaveBeenCalledTimes(1)
    expect(onPressImage.mock.calls[0][0]).toMatchObject({ _id: 2, image: 'file:///b.png' })
    expect(isViewerOpen(toJSON())).toBe(false)
  })

  it('draws the viewer\'s pages with renderMediaViewerPage', async () => {
    const renderMediaViewerPage = (page: MediaViewerPageProps) => <Text>{`custom ${page.message._id} at ${page.index}`}</Text>
    const { getByText } = await renderBase(
      <Chat messages={[messages[0]]} user={{ _id: 1 }} onSend={() => {}} renderMediaViewerPage={renderMediaViewerPage} />
    )
    await waitForRows()
    await tapPhoto()

    expect(getByText('custom 2 at 0')).toBeTruthy()
  })
})
