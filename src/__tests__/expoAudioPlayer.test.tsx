import React from 'react'
import { act, fireEvent } from '@testing-library/react-native'

import { MediaPlaybackContext, createMediaPlaybackController } from '../components/mediaPlayback'
import { MessageAudio } from '../MessageAudio'
import { IMessage } from '../Models'
import { render } from './renderWithGestureRoot'

interface MockStatus {
  isLoaded: boolean
  playing: boolean
  currentTime: number
  duration: number
  didJustFinish: boolean
}

const mockAudio = {
  status: {} as MockStatus,
  listeners: new Set<(status: MockStatus) => void>(),
  update: (() => {}) as (changes: Partial<MockStatus>) => void,
}

// expo-audio without react-native-audio-api: the plain player.
jest.mock('expo-audio', () => {
  const { useEffect, useState } = require('react')
  const player = {
    seekTo: async (currentTime: number) => mockAudio.update({ currentTime, didJustFinish: false }),
    play: () => mockAudio.update({ playing: true, didJustFinish: false }),
    pause: () => mockAudio.update({ playing: false }),
    setPlaybackRate: () => {},
    addListener: (_event: string, listener: (status: MockStatus) => void) => {
      mockAudio.listeners.add(listener)
      return { remove: () => mockAudio.listeners.delete(listener) }
    },
  }
  return {
    useAudioPlayer: () => player,
    useAudioPlayerStatus: () => {
      const [status, setStatus] = useState(mockAudio.status)
      useEffect(() => {
        mockAudio.listeners.add(setStatus)
        return () => mockAudio.listeners.delete(setStatus)
      }, [])
      return status
    },
  }
}, { virtual: true })

const message: IMessage = { _id: 'v1', text: '', createdAt: 0, user: { _id: 2 }, audio: 'file://note.m4a', duration: 5 }

describe('voice note played with expo-audio', () => {
  beforeEach(() => {
    mockAudio.status = { isLoaded: true, playing: false, currentTime: 0, duration: 5, didJustFinish: false }
    mockAudio.listeners.clear()
    mockAudio.update = changes => {
      mockAudio.status = { ...mockAudio.status, ...changes }
      mockAudio.listeners.forEach(listener => listener(mockAudio.status))
    }
  })

  const mount = async () => {
    const controller = createMediaPlaybackController()
    controller.setMessages([message], true)
    const utils = await render(
      <MediaPlaybackContext.Provider value={controller}>
        <MessageAudio currentMessage={message} />
      </MediaPlaybackContext.Provider>
    )
    return { ...utils, controller }
  }
  const update = (changes: Partial<MockStatus>) => act(async () => mockAudio.update(changes))

  it('is no longer the current note once it has played to its end', async () => {
    const { controller, getByLabelText } = await mount()
    await fireEvent.press(getByLabelText('play'))
    await update({ currentTime: 3 })
    expect(controller.getNowPlaying()).toMatchObject({ messageId: 'v1', isPlaying: true })

    // The player stays at the end of the file.
    await update({ playing: false, currentTime: 5, didJustFinish: true })
    expect(controller.getNowPlaying()).toBeNull()

    // A later status, for a new speed say, no longer says it has just finished.
    await update({ didJustFinish: false })
    expect(controller.getNowPlaying()).toBeNull()
  })

  it('stays current while it is paused part-way', async () => {
    const { controller, getByLabelText } = await mount()
    await fireEvent.press(getByLabelText('play'))
    await update({ currentTime: 3 })
    await fireEvent.press(getByLabelText('pause'))
    expect(controller.getNowPlaying()).toMatchObject({ messageId: 'v1', isPlaying: false })
  })
})
