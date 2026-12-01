import React from 'react'
import { act } from '@testing-library/react-native'

import { MediaPlaybackContext, createMediaPlaybackController } from '../components/mediaPlayback'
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
