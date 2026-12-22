import React from 'react'
import { act, fireEvent } from '@testing-library/react-native'

import { MediaPlaybackContext, claimPlayback, createMediaPlaybackController, stopAllPlayback } from '../components/mediaPlayback'
import { MessageAudio } from '../MessageAudio'
import { IMessage } from '../Models'
import { render } from './renderWithGestureRoot'

const mockAudio = {
  decoded: [] as string[],
  /** Files that cannot be decoded, and addresses that cannot be fetched. */
  broken: new Set<string>(),
  sources: [] as { start: jest.Mock }[],
  /** Holds a decode open, as a long note does. */
  decodeGate: null as Promise<void> | null,
}

// Stable shared values across renders, as in WaveformPlayer.test.tsx.
jest.mock('react-native-reanimated', () => {
  const {
    createJSReanimatedModule,
  } = require('react-native-reanimated/src/ReanimatedModule/js-reanimated/JSReanimated')
  Object.getPrototypeOf(createJSReanimatedModule()).setCSSEventHandler = () => {}

  const { useRef } = require('react')
  const mock = require('react-native-reanimated/mock')
  return {
    ...mock,
    __esModule: true,
    useSharedValue: (init: unknown) => {
      const ref = useRef(null)
      if (!ref.current)
        ref.current = mock.useSharedValue(init)
      return ref.current
    },
  }
})

jest.mock('react-native-audio-api', () => ({
  AudioManager: { setAudioSessionOptions: () => {} },
  decodeAudioData: async (source: string) => {
    mockAudio.decoded.push(source)
    await mockAudio.decodeGate
    if (mockAudio.broken.has(source))
      throw new Error('Cannot decode')
    return { duration: 12, getChannelData: () => new Float32Array(1200).fill(0.5) }
  },
  AudioContext: function AudioContext (this: any) {
    this.currentTime = 0
    this.destination = {}
    this.createBufferSource = () => {
      const source = { playbackRate: { value: 1 }, connect: () => {}, start: jest.fn(), stop: () => {}, onended: null }
      mockAudio.sources.push(source)
      return source
    }
  },
}), { virtual: true })

jest.mock('../components/mediaDownload', () => ({
  isRemoteUri: (uri: string) => uri.startsWith('https:'),
  downloadWithProgress: (uri: string) => ({
    promise: mockAudio.broken.has(uri) ? Promise.reject(new Error('Not found')) : Promise.resolve(`downloaded ${uri}`),
    abort: () => {},
  }),
}))

const note = (extra: Partial<IMessage> = {}): IMessage => ({
  _id: 'v1',
  text: '',
  createdAt: 0,
  user: { _id: 2 },
  audio: 'file://note.m4a',
  ...extra,
})

const settle = async () => {
  await act(async () => {})
  await act(async () => {})
}

const mount = async (message: IMessage, props: Partial<React.ComponentProps<typeof MessageAudio>> = {}) => {
  const controller = createMediaPlaybackController()
  controller.setOptions({ isAutoPlayNextEnabled: true, isRoundVideoAutoplayEnabled: false })
  controller.setMessages([message], true)
  const element = (current: IMessage) => (
    <MediaPlaybackContext.Provider value={controller}>
      <MessageAudio currentMessage={current} {...props} />
    </MediaPlaybackContext.Provider>
  )
  const utils = await render(element(message))
  await settle()
  const rerenderWith = async (next: IMessage) => {
    await utils.rerender(element(next))
    await settle()
  }
  return { ...utils, controller, rerenderWith }
}

beforeEach(() => {
  mockAudio.decoded = []
  mockAudio.broken.clear()
  mockAudio.sources = []
  mockAudio.decodeGate = null
})

describe('a voice note given a new uri', () => {
  it('shows the player once a file that failed to decode is replaced', async () => {
    mockAudio.broken.add('file://gone.m4a')
    const { queryByLabelText, getByLabelText, rerenderWith } = await mount(note({ audio: 'file://gone.m4a' }))
    expect(queryByLabelText('play')).toBeNull()

    await rerenderWith(note({ audio: 'file://note.m4a' }))
    await fireEvent.press(getByLabelText('play'))
    expect(mockAudio.sources[0].start).toHaveBeenCalledTimes(1)
  })

  it('fetches it when the download of the old one failed', async () => {
    mockAudio.broken.add('https://x/expired.m4a')
    const { getByLabelText, rerenderWith } = await mount(note({ audio: 'https://x/expired.m4a' }))
    expect(getByLabelText('download')).toBeTruthy()

    await rerenderWith(note({ audio: 'https://x/note.m4a' }))
    expect(getByLabelText('play')).toBeTruthy()
  })

  it('retries a failed download on a tap', async () => {
    mockAudio.broken.add('https://x/note.m4a')
    const { getByLabelText } = await mount(note({ audio: 'https://x/note.m4a' }))

    mockAudio.broken.clear()
    await fireEvent.press(getByLabelText('download'))
    await settle()
    expect(getByLabelText('play')).toBeTruthy()
  })
})

describe('a voice note that comes with its waveform and duration', () => {
  const known = (extra: Partial<IMessage> = {}) => note({ waveform: [0.2, 0.8, 0.5], duration: 12, ...extra })

  it('is downloaded, but decoded only when it is first played', async () => {
    const { getByLabelText } = await mount(known({ audio: 'https://x/note.m4a' }))
    expect(getByLabelText('play')).toBeTruthy()
    expect(mockAudio.decoded).toEqual([])

    await fireEvent.press(getByLabelText('play'))
    await settle()
    expect(mockAudio.decoded).toEqual(['downloaded https://x/note.m4a'])
    expect(mockAudio.sources[0].start).toHaveBeenCalledWith(0, 0)
    expect(getByLabelText('pause')).toBeTruthy()

    await fireEvent.press(getByLabelText('pause'))
    await fireEvent.press(getByLabelText('play'))
    expect(mockAudio.decoded).toHaveLength(1)
  })

  it('decodes at once without a duration', async () => {
    await mount(known({ duration: undefined }))
    expect(mockAudio.decoded).toEqual(['file://note.m4a'])
  })

  it('starts with autoPlay, and as the next note', async () => {
    const auto = await mount(known(), { autoPlay: true })
    expect(mockAudio.sources).toHaveLength(1)
    await auto.unmount()

    const older = known({ _id: 'older' })
    const { controller } = await mount(known())
    controller.setMessages([known(), older], true)
    await act(async () => controller.onEnded('older'))
    await settle()
    expect(mockAudio.sources).toHaveLength(2)
  })

  it.each([
    ['another note', () => claimPlayback('other', () => {})],
    ['a recording', stopAllPlayback],
  ])('does not start over %s begun while it was being decoded', async (_name, begin) => {
    let open = () => {}
    mockAudio.decodeGate = new Promise<void>(resolve => {
      open = resolve
    })
    const { getByLabelText } = await mount(known())
    await fireEvent.press(getByLabelText('play'))
    begin()
    open()
    await settle()
    expect(mockAudio.sources).toHaveLength(0)

    await fireEvent.press(getByLabelText('play'))
    expect(mockAudio.sources).toHaveLength(1)
  })

  it('does not start by itself when a file that failed on a tap is replaced', async () => {
    mockAudio.broken.add('file://gone.m4a')
    const { getByLabelText, queryByLabelText, rerenderWith } = await mount(known({ audio: 'file://gone.m4a' }))
    await fireEvent.press(getByLabelText('play'))
    await settle()
    expect(queryByLabelText('play')).toBeNull()

    await rerenderWith(known())
    expect(getByLabelText('play')).toBeTruthy()
    expect(mockAudio.sources).toHaveLength(0)
  })

  it('plays a replaced file, not the one decoded before it', async () => {
    const { getByLabelText, rerenderWith } = await mount(known())
    await fireEvent.press(getByLabelText('play'))
    await settle()
    await rerenderWith(known({ audio: 'file://other.m4a' }))

    await fireEvent.press(getByLabelText('play'))
    await settle()
    expect(mockAudio.decoded).toEqual(['file://note.m4a', 'file://other.m4a'])
    expect(mockAudio.sources).toHaveLength(2)
  })
})
