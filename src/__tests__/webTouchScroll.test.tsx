import React from 'react'

import { Message, MessageProps, VoiceWaveform } from '..'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'

const mockTouchActions: (string | undefined)[] = []
jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual('react-native-gesture-handler')
  return {
    ...actual,
    GestureDetector: (props: { touchAction?: string }) => {
      mockTouchActions.push(props.touchAction)
      return <actual.GestureDetector {...props} />
    },
  }
})

jest.mock('react-native-audio-api', () => ({ AudioContext: jest.fn(() => ({ decodeAudioData: () => new Promise(() => {}), close: jest.fn() })) }), { virtual: true })

jest.mock('expo-video', () => ({ VideoView: () => null, useVideoPlayer: () => null, createVideoPlayer: () => ({ addListener: () => ({ remove: jest.fn() }), play: jest.fn(), pause: jest.fn(), release: jest.fn(), replaceAsync: () => Promise.resolve() }) }), { virtual: true })

const touchActionsOf = async (props: Partial<MessageProps<typeof DEFAULT_TEST_MESSAGE>>) => {
  mockTouchActions.length = 0
  await render(
    <Message user={{ _id: 1 }} currentMessage={DEFAULT_TEST_MESSAGE} position='left' {...props} />
  )
  return [...new Set(mockTouchActions)]
}

// A detector keeps every touch from the browser unless told otherwise: with one left at its
// default, a finger on a message does not scroll the list on the web.
describe('a finger on a message, on the web', () => {
  const reactions = { isEnabled: true, onReactionPress: jest.fn() }

  it('scrolls the list past the press and the long press', async () => {
    expect(await touchActionsOf({ reactions })).toEqual(['pan-y'])
  })

  it('scrolls the list past the long press behind a bubble with its gestures off', async () => {
    expect(await touchActionsOf({ reactions, isMessageGestureEnabled: false })).toEqual(['pan-y'])
  })

  it('scrolls the list past the swipe to reply', async () => {
    expect(await touchActionsOf({ swipeToReply: { isEnabled: true, onSwipe: jest.fn() } })).toEqual(['pan-y'])
  })

  it('scrolls the list past the waveform of a voice message', async () => {
    const currentMessage = { ...DEFAULT_TEST_MESSAGE, text: '', audio: 'file://note.m4a' }
    expect(await touchActionsOf({ currentMessage })).toEqual(['pan-y'])
  })

  it('scrolls the list past a round video note', async () => {
    const currentMessage = { ...DEFAULT_TEST_MESSAGE, text: '', video: 'file://note.mp4', videoNote: true, duration: 9 }
    expect(await touchActionsOf({ currentMessage })).toEqual(['pan-y'])
  })

  it('scrolls the list past a `VoiceWaveform` that seeks', async () => {
    mockTouchActions.length = 0
    await render(<VoiceWaveform color='black' onSeek={jest.fn()} />)
    expect([...new Set(mockTouchActions)]).toEqual(['pan-y'])
  })
})
