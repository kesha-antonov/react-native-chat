import React from 'react'
import { act, fireEvent } from '@testing-library/react-native'

import {
  LiftedPlaybackContext,
  MediaPlaybackContext,
  createMediaPlaybackController,
} from '../components/mediaPlayback'
import { MessageAudio } from '../MessageAudio'
import { IMessage } from '../Models'
import { render } from './renderWithGestureRoot'

const sources: any[] = []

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
  AudioContext: function AudioContext (this: any) {
    this.currentTime = 0
    this.destination = {}
    this.decodeAudioData = () => Promise.resolve({
      duration: 12,
      getChannelData: () => new Float32Array(1200).fill(0.5),
    })
    this.createBufferSource = () => {
      const source = {
        playbackRate: { value: 1 },
        connect: () => {},
        start: jest.fn(),
        stop: jest.fn(),
        onended: null,
      }
      sources.push(source)
      return source
    }
    this.close = () => {}
  },
}), { virtual: true })

const options = { isAutoPlayNextEnabled: true, isRoundVideoAutoplayEnabled: false }

const note = (extra: Partial<IMessage> = {}): IMessage => ({
  _id: 'v1',
  text: '',
  createdAt: 0,
  user: { _id: 2 },
  audio: 'file://note.m4a',
  duration: 12,
  ...extra,
})

type Controller = ReturnType<typeof createMediaPlaybackController>

const newController = (messages: IMessage[], extra: object = {}) => {
  const controller = createMediaPlaybackController()
  controller.setOptions({ ...options, ...extra })
  controller.setMessages(messages, true)
  return controller
}

const inChat = (controller: Controller | null, children: React.ReactNode) =>
  <MediaPlaybackContext.Provider value={controller}>{children}</MediaPlaybackContext.Provider>

// Mounts, then lets the decode promise settle and the autoplay effect run.
const mount = async (element: React.ReactElement) => {
  const utils = await render(element)
  await act(async () => {})
  await act(async () => {})
  return utils
}

describe('voice note autoPlay and onPlaybackEnded', () => {
  beforeEach(() => {
    sources.length = 0
    jest.spyOn(global, 'requestAnimationFrame').mockImplementation(() => 0)
    jest.spyOn(global, 'cancelAnimationFrame').mockImplementation(() => {})
  })

  it('does not start on its own without autoPlay', async () => {
    const message = note()
    const { getByLabelText } = await mount(inChat(newController([message]), <MessageAudio currentMessage={message} />))

    expect(sources).toHaveLength(0)
    expect(getByLabelText('play')).toBeTruthy()
  })

  it('starts from the beginning once the note has decoded, and reports an unread note as read', async () => {
    const onMediaRead = jest.fn()
    const message = note({ isMediaUnread: true })
    const controller = newController([message], { onMediaRead })
    const { getByLabelText } = await mount(inChat(controller, <MessageAudio currentMessage={message} autoPlay />))

    expect(sources).toHaveLength(1)
    expect(sources[0].start).toHaveBeenCalledWith(0, 0)
    expect(getByLabelText('pause')).toBeTruthy()
    expect(onMediaRead).toHaveBeenCalledTimes(1)
  })

  it('does not start again on a re-render, or after the user paused it', async () => {
    const message = note()
    const controller = newController([message])
    const { getByLabelText, rerender } = await mount(inChat(controller, <MessageAudio currentMessage={message} autoPlay />))

    await fireEvent.press(getByLabelText('pause'))
    await rerender(inChat(controller, <MessageAudio currentMessage={{ ...message }} autoPlay />))
    await act(async () => {})

    expect(sources).toHaveLength(1)
    expect(getByLabelText('play')).toBeTruthy()
  })

  it('starts once per message in a chat: not again when its row mounts back', async () => {
    const message = note()
    const controller = newController([message])
    const first = await mount(inChat(controller, <MessageAudio currentMessage={message} autoPlay />))
    expect(sources).toHaveLength(1)

    // The row scrolled away and came back.
    await first.unmount()
    const second = await mount(inChat(controller, <MessageAudio currentMessage={message} autoPlay />))

    expect(sources).toHaveLength(1)
    expect(second.getByLabelText('play')).toBeTruthy()
  })

  it('a second autoplaying note takes over from the first: one plays at a time', async () => {
    const older = note({ _id: 'older' })
    const newer = note({ _id: 'newer', audio: 'file://newer.m4a' })
    const controller = newController([newer, older])
    const { getAllByLabelText } = await mount(inChat(controller, (
      <>
        <MessageAudio currentMessage={older} autoPlay />
        <MessageAudio currentMessage={newer} autoPlay />
      </>
    )))

    expect(sources).toHaveLength(2)
    expect(sources[0].stop).toHaveBeenCalled()
    expect(sources[1].stop).not.toHaveBeenCalled()
    expect(getAllByLabelText('pause')).toHaveLength(1)
  })

  it('never autoplays a view-once note, a note in transfer, or the long-press copy', async () => {
    const viewOnce = note({ _id: 'once', isViewOnce: true })
    const uploading = note({ _id: 'up', transfer: { type: 'upload', progress: 0.5 } })
    const plain = note({ _id: 'copy' })
    const controller = newController([viewOnce, uploading, plain])

    await mount(inChat(controller, <MessageAudio currentMessage={viewOnce} autoPlay />))
    await mount(inChat(controller, <MessageAudio currentMessage={uploading} autoPlay />))
    await mount(inChat(null, (
      <LiftedPlaybackContext.Provider value={controller}>
        <MessageAudio currentMessage={plain} autoPlay />
      </LiftedPlaybackContext.Provider>
    )))

    expect(sources).toHaveLength(0)
  })

  it('calls onPlaybackEnded when the note plays to its end, not for a pause', async () => {
    const onPlaybackEnded = jest.fn()
    const message = note()
    const { getByLabelText } = await mount(inChat(
      newController([message]),
      <MessageAudio currentMessage={message} onPlaybackEnded={onPlaybackEnded} />
    ))

    await fireEvent.press(getByLabelText('play'))
    await fireEvent.press(getByLabelText('pause'))
    // `stop()` fires `ended` too.
    await act(async () => {
      sources[0].onended()
    })
    expect(onPlaybackEnded).not.toHaveBeenCalled()

    await fireEvent.press(getByLabelText('play'))
    await act(async () => {
      sources[1].onended()
    })
    expect(onPlaybackEnded).toHaveBeenCalledTimes(1)
    expect(getByLabelText('play')).toBeTruthy()
  })

  it('a note whose row goes away mid-play ends silently: no onPlaybackEnded, no next note', async () => {
    const onPlaybackEnded = jest.fn()
    const playNext = jest.fn()
    const message = note()
    const newer = note({ _id: 'newer' })
    const controller = newController([newer, message])
    controller.register('newer', { play: playNext })
    const { getByLabelText, unmount } = await mount(inChat(
      controller,
      <MessageAudio currentMessage={message} onPlaybackEnded={onPlaybackEnded} />
    ))

    await fireEvent.press(getByLabelText('play'))
    await unmount()
    await act(async () => {
      sources[0].onended()
    })

    expect(sources[0].stop).toHaveBeenCalled()
    expect(onPlaybackEnded).not.toHaveBeenCalled()
    expect(playNext).not.toHaveBeenCalled()
  })

  it('a playing note whose file is replaced stops and shows as stopped', async () => {
    const onPlaybackEnded = jest.fn()
    const message = note()
    const controller = newController([message])
    const { getByLabelText, rerender } = await mount(inChat(
      controller,
      <MessageAudio currentMessage={message} autoPlay onPlaybackEnded={onPlaybackEnded} />
    ))
    expect(getByLabelText('pause')).toBeTruthy()

    // The upload finished: the local file gives way to another one.
    await rerender(inChat(
      controller,
      <MessageAudio currentMessage={{ ...message, audio: 'file://uploaded.m4a' }} autoPlay onPlaybackEnded={onPlaybackEnded} />
    ))
    await act(async () => {})
    await act(async () => {})

    expect(sources[0].stop).toHaveBeenCalled()
    expect(getByLabelText('play')).toBeTruthy()
    // Not played again for the same message, and not reported as played to the end.
    expect(sources).toHaveLength(1)
    expect(onPlaybackEnded).not.toHaveBeenCalled()
  })
})
