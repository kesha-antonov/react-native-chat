import React from 'react'
import { act } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { MediaPlaybackContext, claimPlayback, createMediaPlaybackController, stopAllPlayback } from '../components/mediaPlayback'
import { MessageVideo } from '../MessageVideo'
import { IMessage } from '../Models'
import { render } from './renderWithGestureRoot'

const mockPlayers: any[] = []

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

const mockFakePlayer = () => {
  const listeners = new Map<string, (payload?: unknown) => void>()
  const player: any = {
    listeners,
    status: 'loading',
    playing: false,
    muted: false,
    loop: false,
    currentTime: 0,
    playbackRate: 1,
    duration: 10,
    play: jest.fn(() => {
      player.playing = true
    }),
    pause: jest.fn(() => {
      player.playing = false
    }),
    release: jest.fn(),
    replaceAsync: jest.fn(async () => {}),
    addListener: jest.fn((event: string, listener: (payload?: unknown) => void) => {
      listeners.set(event, listener)
      return { remove: () => listeners.delete(event) }
    }),
  }
  return player
}

jest.mock('expo-video', () => {
  const { View } = require('react-native')
  return {
    VideoView: View,
    useVideoPlayer: () => {
      const { useState } = require('react')
      const [player] = useState(() => {
        const created = mockFakePlayer()
        mockPlayers.push(created)
        return created
      })
      return player
    },
    createVideoPlayer: () => {
      const player = mockFakePlayer()
      mockPlayers.push(player)
      return player
    },
  }
}, { virtual: true })

jest.mock('react-native-audio-api', () => ({
  AudioManager: { setAudioSessionOptions: () => {} },
}), { virtual: true })

const note = (extra: Partial<IMessage> = {}): IMessage => ({
  _id: 'r1',
  text: '',
  createdAt: 0,
  user: { _id: 2 },
  video: 'file://note.mp4',
  videoNote: true,
  duration: 10,
  ...extra,
})

const newController = (messages: IMessage[], extra: object = {}) => {
  const controller = createMediaPlaybackController()
  controller.setOptions({ isAutoPlayNextEnabled: false, isRoundVideoAutoplayEnabled: false, ...extra })
  controller.setMessages(messages, true)
  return controller
}

const inChat = (controller: ReturnType<typeof createMediaPlaybackController>, children: React.ReactNode) =>
  <MediaPlaybackContext.Provider value={controller}>{children}</MediaPlaybackContext.Provider>

/** The player has loaded enough to play. */
const makeReady = (player: any) => act(async () => {
  player.status = 'readyToPlay'
  player.listeners.get('statusChange')?.({ status: 'readyToPlay' })
})

describe('video autoPlay', () => {
  beforeEach(() => {
    mockPlayers.length = 0
  })

  it('a round note rests on its first frame until it is tapped', async () => {
    const message = note()
    await render(inChat(newController([message]), <MessageVideo currentMessage={message} />))
    await makeReady(mockPlayers[0])

    expect(mockPlayers[0].play).not.toHaveBeenCalled()
    expect(mockPlayers[0].muted).toBe(true)
  })

  it('the silent loop starts once the player is ready, when the chat turns it on', async () => {
    const message = note()
    const controller = newController([message], { isRoundVideoAutoplayEnabled: true })
    await render(inChat(controller, <MessageVideo currentMessage={message} />))
    expect(mockPlayers[0].play).not.toHaveBeenCalled()

    await makeReady(mockPlayers[0])
    expect(mockPlayers[0].play).toHaveBeenCalledTimes(1)
    expect(mockPlayers[0]).toMatchObject({ muted: true, loop: true })
  })

  it('autoPlay plays a round note with sound from the start, once per message', async () => {
    const message = note({ isMediaUnread: true })
    const onMediaRead = jest.fn()
    const controller = newController([message], { onMediaRead })
    const first = await render(inChat(controller, <MessageVideo currentMessage={message} autoPlay />))
    await makeReady(mockPlayers[0])

    expect(mockPlayers[0].play).toHaveBeenCalledTimes(1)
    expect(mockPlayers[0]).toMatchObject({ muted: false, loop: false })
    expect(controller.getNowPlaying()).toMatchObject({ messageId: 'r1', kind: 'round', isPlaying: true })
    expect(onMediaRead).toHaveBeenCalledTimes(1)

    // It played to its end; later its row scrolls away and comes back.
    await act(async () => {
      mockPlayers[0].listeners.get('playToEnd')?.()
    })
    await first.unmount()
    await render(inChat(controller, <MessageVideo currentMessage={message} autoPlay />))
    const again = mockPlayers[mockPlayers.length - 1]
    const playsBefore = again.play.mock.calls.length
    await makeReady(again)

    expect(again.play.mock.calls.length).toBe(playsBefore)
    expect(controller.getNowPlaying()).toBeNull()
  })

  it('never autoplays a view-once round note or one still in transfer', async () => {
    const viewOnce = note({ _id: 'once', isViewOnce: true })
    const downloading = note({ _id: 'down', isDownloadRequired: true })
    const controller = newController([viewOnce, downloading])
    await render(inChat(controller, (
      <>
        <MessageVideo currentMessage={viewOnce} autoPlay />
        <MessageVideo currentMessage={downloading} autoPlay />
      </>
    )))
    await makeReady(mockPlayers[0])
    await makeReady(mockPlayers[1])

    expect(mockPlayers[0].play).not.toHaveBeenCalled()
    expect(mockPlayers[1].play).not.toHaveBeenCalled()
  })

  it('autoPlay starts an inline video once it is ready, and a note starting pauses it', async () => {
    const message = note({ _id: 'clip', videoNote: false })
    const voice = jest.fn()
    const controller = newController([message])
    const { rerender } = await render(inChat(controller, <MessageVideo currentMessage={message} autoPlay />))
    const player = mockPlayers[0]
    expect(player.play).not.toHaveBeenCalled()

    await makeReady(player)
    expect(player.play).toHaveBeenCalledTimes(1)

    // Not again on a re-render.
    await rerender(inChat(controller, <MessageVideo currentMessage={{ ...message }} autoPlay />))
    expect(player.play).toHaveBeenCalledTimes(1)

    const { claimPlayback } = require('../components/mediaPlayback')
    claimPlayback('voice', voice)
    expect(player.pause).toHaveBeenCalledTimes(1)
  })

  it('an inline video does not start on its own without autoPlay', async () => {
    const message = note({ _id: 'clip', videoNote: false })
    await render(inChat(newController([message]), <MessageVideo currentMessage={message} />))
    await makeReady(mockPlayers[0])

    expect(mockPlayers[0].play).not.toHaveBeenCalled()
  })
})

/** A player event, as expo-video sends it. */
const emit = (player: any, event: string, payload?: unknown) => act(async () => {
  player.listeners.get(event)?.(payload)
})

describe('inline video played with its own controls', () => {
  beforeEach(() => {
    mockPlayers.length = 0
  })

  /** A tap on the native play button: the player starts without the library asking it to. */
  const playNatively = (player: any) => {
    player.playing = true
    return emit(player, 'playingChange', { isPlaying: true })
  }
  const mountVideo = async () => {
    const message = note({ _id: 'clip', videoNote: false })
    await render(inChat(newController([message]), <MessageVideo currentMessage={message} />))
    await makeReady(mockPlayers[0])
    return mockPlayers[0]
  }

  it('stops the note that is playing', async () => {
    const player = await mountVideo()
    const stopVoice = jest.fn()
    claimPlayback('voice', stopVoice)

    await playNatively(player)
    expect(stopVoice).toHaveBeenCalledWith('replaced')
    expect(player.playing).toBe(true)
  })

  it('pauses when a note starts', async () => {
    const player = await mountVideo()
    await playNatively(player)

    claimPlayback('voice', jest.fn())
    expect(player.playing).toBe(false)
  })

  it('pauses when a recording starts', async () => {
    const player = await mountVideo()
    await playNatively(player)

    stopAllPlayback()
    expect(player.playing).toBe(false)
  })
})

const tapNote = () => act(() => {
  fireGestureHandler(getByGestureTestId('video-note-tap'), [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }])
})

const failLoading = (player: any) => {
  player.status = 'error'
  return emit(player, 'statusChange', { status: 'error' })
}

describe('a round note that cannot be loaded', () => {
  beforeEach(() => {
    mockPlayers.length = 0
  })

  it('does not start on a tap', async () => {
    const onMediaRead = jest.fn()
    const message = note({ isMediaUnread: true })
    const controller = newController([message], { onMediaRead })
    await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    await failLoading(mockPlayers[0])

    await tapNote()
    expect(mockPlayers[0].play).not.toHaveBeenCalled()
    expect(onMediaRead).not.toHaveBeenCalled()
    expect(controller.getNowPlaying()).toBeNull()
  })

  it('loads again on a tap, and plays once it has', async () => {
    const onMediaRead = jest.fn()
    const message = note({ isMediaUnread: true })
    const controller = newController([message], { onMediaRead })
    await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    const [player] = mockPlayers
    await failLoading(player)
    await tapNote()
    expect(player.replaceAsync).toHaveBeenCalledWith('file://note.mp4')

    await makeReady(player)
    expect(player.play).toHaveBeenCalledTimes(1)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })
    expect(onMediaRead).toHaveBeenCalledTimes(1)
  })

  it('does not play over what was started while it loaded again', async () => {
    const message = note()
    const controller = newController([message])
    await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    const [player] = mockPlayers
    await failLoading(player)
    await tapNote()
    await act(async () => claimPlayback('another', () => {}))
    await makeReady(player)
    expect(player.play).not.toHaveBeenCalled()
  })

  it('waits for another tap when it fails again', async () => {
    const message = note()
    const controller = newController([message])
    await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    const [player] = mockPlayers
    await failLoading(player)
    await tapNote()
    await act(async () => {
      player.status = 'loading'
      player.listeners.get('statusChange')?.({ status: 'loading' })
    })
    await failLoading(player)
    // Loaded by itself later: nobody is waiting for it any more.
    await makeReady(player)
    expect(player.play).not.toHaveBeenCalled()
    expect(player.replaceAsync).toHaveBeenCalledTimes(1)
  })

  it('stops when loading fails after it was started', async () => {
    const message = note()
    const controller = newController([message])
    const { getByLabelText } = await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    await tapNote()
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })

    await failLoading(mockPlayers[0])
    expect(controller.getNowPlaying()).toBeNull()
    expect(getByLabelText('play video note')).toBeTruthy()
  })
})

describe('a round note the system pauses', () => {
  const wait = (ms: number) => act(async () => {
    jest.advanceTimersByTime(ms)
  })

  beforeEach(() => {
    mockPlayers.length = 0
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  const mountPlaying = async () => {
    const message = note()
    const controller = newController([message])
    const { getByLabelText } = await render(inChat(controller, <MessageVideo currentMessage={message} position='left' />))
    const player = mockPlayers[0]
    await makeReady(player)
    await tapNote()
    await emit(player, 'playingChange', { isPlaying: true })
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })
    return { controller, player, getByLabelText }
  }

  it('shows as paused, and a tap plays it on', async () => {
    const { controller, player, getByLabelText } = await mountPlaying()
    player.currentTime = 4

    // A phone call: expo-video pauses the player itself.
    player.playing = false
    await emit(player, 'playingChange', { isPlaying: false })
    await wait(1000)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: false })
    expect(getByLabelText('play video note')).toBeTruthy()

    await tapNote()
    expect(player.playing).toBe(true)
    expect(player.currentTime).toBe(4)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })
  })

  it('keeps playing through a stall', async () => {
    const { controller, player } = await mountPlaying()
    player.currentTime = 4

    player.status = 'loading'
    player.playing = false
    await emit(player, 'playingChange', { isPlaying: false })
    await wait(5000)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })

    player.status = 'readyToPlay'
    player.playing = true
    await emit(player, 'playingChange', { isPlaying: true })
    await wait(1000)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })
  })

  it('leaves a natural end to playToEnd', async () => {
    const { controller, player } = await mountPlaying()
    player.currentTime = 10
    player.playing = false
    await emit(player, 'playingChange', { isPlaying: false })
    await wait(1000)
    expect(controller.getNowPlaying()).toMatchObject({ isPlaying: true })

    await emit(player, 'playToEnd')
    expect(controller.getNowPlaying()).toBeNull()
  })
})
