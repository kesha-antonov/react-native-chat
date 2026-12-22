import { act, renderHook } from '@testing-library/react-native'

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
