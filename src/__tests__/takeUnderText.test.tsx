import React from 'react'
import { fireEvent } from '@testing-library/react-native'

import { VoiceMessageInputProps, VoiceRecordingState } from '../components/VoiceMessageInput'
import { render } from './renderWithGestureRoot'

const mockLife = { mounts: 0, unmounts: 0 }

// Stands in for the recorder: one tap starts a locked take, the next one ends it.
jest.mock('../components/VoiceMessageInput', () => {
  const { createElement, forwardRef, useEffect, useState } = jest.requireActual('react')
  const { Pressable } = jest.requireActual('react-native')
  const idle: VoiceRecordingState = { active: false, locked: false, elapsed: 0, cancelArmed: false, levels: [], preview: null }
  return {
    isVoiceRecordingAvailable: true,
    VoiceMessageInput: forwardRef(function MockVoiceMessageInput ({ onStateChange, onSend }: VoiceMessageInputProps) {
      const [isRecording, setIsRecording] = useState(false)
      useEffect(() => {
        mockLife.mounts++
        return () => {
          mockLife.unmounts++
        }
      }, [])
      return createElement(Pressable, {
        accessibilityLabel: 'mic',
        onPress: () => {
          setIsRecording(!isRecording)
          onStateChange?.(isRecording ? idle : { ...idle, active: true, locked: true })
          if (isRecording)
            onSend?.([{ audio: 'file:///take.m4a' }] as never, false)
        },
      })
    }),
  }
})

// eslint-disable-next-line import/first
import { InputToolbar } from '..'

it('keeps a voice take going when text arrives under it', async () => {
  const onSend = jest.fn()
  const toolbar = (text: string) => <InputToolbar text={text} {...{ onSend }} />
  const utils = await render(toolbar(''))
  await fireEvent.press(utils.getByLabelText('mic'))
  mockLife.mounts = 0
  mockLife.unmounts = 0

  // A draft restored by the app, or an edit started from the message menu.
  await utils.rerender(toolbar('restored draft'))
  expect(mockLife).toEqual({ mounts: 0, unmounts: 0 })

  // The take ends as usual, and the send button takes over.
  await fireEvent.press(utils.getByLabelText('mic'))
  expect(onSend).toHaveBeenCalledWith([{ audio: 'file:///take.m4a' }], false)
  expect(utils.queryByLabelText('mic')).toBeNull()
})
