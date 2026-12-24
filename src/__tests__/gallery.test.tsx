import React from 'react'
import { act, fireEvent, render, renderHook } from '@testing-library/react-native'

import { AttachmentMenu } from '../attachments/AttachmentMenu'
import { useGallery } from '../attachments/gallery'
import { resetOptionalModules } from '../optional'

const mockLibrary = {
  isGranted: true,
  /** Newest first, as the library returns them. */
  ids: [] as string[],
  /** Holds the next pages back, the way a slow library does. */
  gate: null as Promise<void> | null,
}

jest.mock('expo-media-library', () => ({
  MediaType: { photo: 'photo', video: 'video' },
  SortBy: { creationTime: 'creationTime' },
  getPermissionsAsync: async () => ({ granted: mockLibrary.isGranted, canAskAgain: false }),
  requestPermissionsAsync: async () => ({ granted: mockLibrary.isGranted }),
  getAssetsAsync: async ({ first, after }: { first: number, after?: string }) => {
    const start = after ? mockLibrary.ids.indexOf(after) + 1 : 0
    const ids = mockLibrary.ids.slice(start, start + first)
    await mockLibrary.gate
    return {
      assets: ids.map(id => ({ id, uri: `file:///${id}.jpg`, mediaType: 'photo' })),
      endCursor: ids[ids.length - 1],
      hasNextPage: start + first < mockLibrary.ids.length,
    }
  },
}), { virtual: true })

const settle = () => act(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})

const mount = async () => {
  const hook = await renderHook(({ isActive }: { isActive: boolean }) => useGallery(isActive), {
    initialProps: { isActive: true },
  })
  await settle()
  const setActive = async (isActive: boolean) => {
    await hook.rerender({ isActive })
    await settle()
  }
  const ids = () => hook.result.current.assets.map(asset => asset.id)
  return { ...hook, setActive, ids }
}

const numbered = (count: number) => Array.from({ length: count }, (_, i) => `photo-${count - i}`)

beforeEach(() => {
  resetOptionalModules()
  mockLibrary.isGranted = true
  mockLibrary.ids = numbered(3)
  mockLibrary.gate = null
})

it('shows a photo taken since the last open, keeping the old ones up until it has it', async () => {
  const gallery = await mount()
  expect(gallery.ids()).toEqual(['photo-3', 'photo-2', 'photo-1'])
  await gallery.setActive(false)

  mockLibrary.ids = numbered(4)
  let open = () => {}
  mockLibrary.gate = new Promise<void>(resolve => {
    open = resolve
  })
  await gallery.setActive(true)
  expect(gallery.result.current.status).toBe('ready')
  expect(gallery.ids()).toEqual(['photo-3', 'photo-2', 'photo-1'])

  open()
  await settle()
  expect(gallery.ids()).toEqual(['photo-4', 'photo-3', 'photo-2', 'photo-1'])
})

it('drops a page asked for before the reopen, and pages on from the fresh one', async () => {
  mockLibrary.ids = numbered(150)
  const gallery = await mount()
  expect(gallery.ids()).toHaveLength(60)

  let open = () => {}
  mockLibrary.gate = new Promise<void>(resolve => {
    open = resolve
  })
  await act(async () => {
    void gallery.result.current.loadMore()
  })
  await gallery.setActive(false)
  mockLibrary.gate = null
  await gallery.setActive(true)
  open()
  await settle()
  expect(gallery.ids()).toHaveLength(60)

  await act(async () => {
    await gallery.result.current.loadMore()
  })
  expect(gallery.ids()).toEqual(numbered(150).slice(0, 120))
})

it('notices access taken away, and given back', async () => {
  const gallery = await mount()
  await gallery.setActive(false)
  mockLibrary.isGranted = false
  await gallery.setActive(true)
  expect(gallery.result.current.status).toBe('denied')

  await gallery.setActive(false)
  mockLibrary.isGranted = true
  await gallery.setActive(true)
  expect(gallery.result.current.status).toBe('ready')
  expect(gallery.ids()).toHaveLength(3)
})

// JavaScript was busy, and what the user did meanwhile is handled in one go: nothing renders
// between the last change and the press on Send.
describe('what came together with the press on Send', () => {
  const openMenu = async () => {
    const onSend = jest.fn()
    const onClose = jest.fn()
    const menu = await render(
      <AttachmentMenu visible inline tabs={['gallery']} onClose={onClose} onSend={onSend} />
    )
    await settle()
    const cells = () => menu.getAllByRole('checkbox')
    await fireEvent.press(cells()[0])
    const press = (element: { props: Record<string, any> }) => element.props.onClick({ nativeEvent: {} })
    const pressSend = () => press(menu.getByLabelText('Send 1'))
    return { ...menu, onSend, onClose, cells, press, pressSend }
  }
  const picked = (id: string) => expect.objectContaining({ uri: `file:///${id}.jpg` })

  it('is in the caption', async () => {
    const { getByLabelText, onSend, pressSend } = await openMenu()
    await act(async () => {
      const { onChangeText } = getByLabelText('Add a caption...').props
      onChangeText('Look at')
      onChangeText('Look at this')
      pressSend()
    })
    await settle()

    expect(onSend).toHaveBeenCalledWith([picked('photo-3')], 'Look at this')
  })

  it('is among the photos', async () => {
    const { cells, onSend, press, pressSend } = await openMenu()
    await act(async () => {
      press(cells()[1])
      pressSend()
    })
    await settle()

    expect(onSend).toHaveBeenCalledWith([picked('photo-3'), picked('photo-2')], '')
  })

  it('leaves the menu open when it took the only photo back', async () => {
    const { cells, onSend, onClose, press, pressSend } = await openMenu()
    await act(async () => {
      press(cells()[0])
      pressSend()
    })
    await settle()

    expect(onSend).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })
})

it('starts with no photos and no caption each time it opens', async () => {
  const onSend = jest.fn()
  const menu = (visible: boolean) => (
    <AttachmentMenu visible={visible} inline tabs={['gallery']} onClose={() => {}} onSend={onSend} />
  )
  const { getByLabelText, getAllByRole, rerender } = await render(menu(true))
  await settle()
  await fireEvent.press(getAllByRole('checkbox')[0])
  await fireEvent.changeText(getByLabelText('Add a caption...'), 'Never sent')
  await rerender(menu(false))
  await settle()
  await rerender(menu(true))
  await settle()

  await fireEvent.press(getAllByRole('checkbox')[2])
  await fireEvent.press(getByLabelText('Send 1'))
  await settle()
  expect(onSend.mock.calls).toEqual([[[expect.objectContaining({ uri: 'file:///photo-1.jpg' })], '']])
})
