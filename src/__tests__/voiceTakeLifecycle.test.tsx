import React from 'react'
import { AppState } from 'react-native'
import { act, renderHook, screen } from '@testing-library/react-native'
import { createGestureController } from 'react-native-gesture-handler/jest-utils'

interface MockRecorder {
  uri: string | null
  status: { isRecording: boolean, mediaServicesDidReset: boolean, metering: number }
  listener: ((status: { hasError?: boolean, error?: string | null, mediaServicesDidReset?: boolean }) => void) | null
  hasRecorded: boolean
  isStopped: boolean
  isReleased: boolean
}

// What the tests steer: every recorder built, every audio mode asked for, and gates that hold
// `prepareToRecordAsync` and `stop` open, the way a slow native call does.
const mockAudio = {
  recorders: [] as MockRecorder[],
  modes: [] as boolean[],
  prepared: [] as { fileName?: string }[],
  permissionGate: null as Promise<void> | null,
  prepareGate: null as Promise<void> | null,
  prepareError: null as Error | null,
  stopGate: null as Promise<void> | null,
  isAllowed: true,
  isAllowedOnceAsked: true,
  asked: 0,
}

// A stand-in for `expo-audio`, which the library resolves as an optional peer.
jest.mock('expo-audio', () => {
  class AudioRecorder {
    uri: string | null = null
    status = { isRecording: false, mediaServicesDidReset: false, metering: -20 }
    listener: MockRecorder['listener'] = null
    hasRecorded = false
    isStopped = false
    isReleased = false
    index = 0

    constructor () {
      this.index = mockAudio.recorders.length + 1
      mockAudio.recorders.push(this)
    }

    async prepareToRecordAsync (options: { fileName?: string }) {
      mockAudio.prepared.push(options)
      await mockAudio.prepareGate
      if (mockAudio.prepareError)
        throw mockAudio.prepareError
      this.uri = `file:///cache/take-${this.index}.m4a`
    }

    record () {
      this.hasRecorded = true
      this.status.isRecording = true
    }

    async stop () {
      await mockAudio.stopGate
      this.isStopped = true
      this.status.isRecording = false
    }

    getStatus () {
      return this.status
    }

    addListener (_name: string, listener: MockRecorder['listener']) {
      this.listener = listener
      return {
        remove: () => {
          this.listener = null
        },
      }
    }

    release () {
      this.isReleased = true
    }
  }

  return {
    useAudioRecorder: () => ({}),
    RecordingPresets: { HIGH_QUALITY: {} },
    AudioModule: {
      AudioRecorder,
      getRecordingPermissionsAsync: async () => {
        await mockAudio.permissionGate
        return { granted: mockAudio.isAllowed }
      },
      requestRecordingPermissionsAsync: async () => {
        mockAudio.asked += 1
        return { granted: mockAudio.isAllowedOnceAsked }
      },
    },
    setAudioModeAsync: async ({ allowsRecording }: { allowsRecording: boolean }) => {
      mockAudio.modes.push(allowsRecording)
    },
  }
}, { virtual: true })

// The system camera behind the record button's video mode.
jest.mock('expo-image-picker', () => ({ launchCameraAsync: async () => ({ canceled: true }) }), { virtual: true })

// eslint-disable-next-line import/first
import { confirmTrimOnResume } from '../components/recordingFeedback'
// eslint-disable-next-line import/first
import { VoiceMessageInputHandle } from '../components/VoiceMessageInput'
// eslint-disable-next-line import/first
import { voiceMessageFields } from '../components/VoiceMessageInput/recorder'
// eslint-disable-next-line import/first
import { useVoiceTake } from '../components/VoiceMessageInput/useVoiceTake'
// eslint-disable-next-line import/first
import { InputToolbar } from '../InputToolbar'
// eslint-disable-next-line import/first
import { AudioRecordingProps } from '../Models'
// eslint-disable-next-line import/first
import { render } from './renderWithGestureRoot'

/** Lets every promise chain in flight run to its next native call. */
const settle = () => act(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})

const gate = () => {
  let open = () => {}
  const promise = new Promise<void>(resolve => {
    open = resolve
  })
  return { promise, open }
}

let now = 0

const mount = async (extra: AudioRecordingProps = {}) => {
  const onSend = jest.fn()
  const onDiscardRecording = jest.fn()
  const onError = jest.fn()
  const onTooShort = jest.fn()
  const ref = React.createRef<VoiceMessageInputHandle>()
  const config = { onDiscardRecording, onError, onTooShort, ...extra }
  const hook = await renderHook(() => useVoiceTake({ config, onSend }, ref))
  return { ...hook, onSend, onDiscardRecording, onError, onTooShort, ref }
}

type Take = Awaited<ReturnType<typeof mount>>

/** Holds the button until the recorder is live, then lets `ms` of the take pass. */
const record = async (take: Take, ms = 2000) => {
  await act(async () => {
    void take.result.current.start()
  })
  await settle()
  now += ms
}

describe('voice take lifecycle', () => {
  beforeEach(() => {
    mockAudio.recorders = []
    mockAudio.modes = []
    mockAudio.prepared = []
    mockAudio.permissionGate = null
    mockAudio.prepareGate = null
    mockAudio.prepareError = null
    mockAudio.stopGate = null
    mockAudio.isAllowed = true
    mockAudio.isAllowedOnceAsked = true
    mockAudio.asked = 0
    now = 1000000
    jest.spyOn(Date, 'now').mockImplementation(() => now)
  })

  it('sends a released take, keeps its file and hands the audio session back', async () => {
    const take = await mount()
    await record(take)
    expect(mockAudio.recorders[0].hasRecorded).toBe(true)

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    expect(take.onSend).toHaveBeenCalledWith({ audio: 'file:///cache/take-1.m4a', duration: 2 }, false)
    expect(take.onDiscardRecording).not.toHaveBeenCalled()
    expect(mockAudio.recorders[0].isReleased).toBe(true)
    expect(mockAudio.modes).toEqual([true, false])
    await take.unmount()
  })

  // On Android asking opens a window of the system's even when the permission is granted. It takes
  // the focus from the composer, and the keyboard goes away and comes back at the start of the take.
  it('does not ask for the microphone once it is allowed', async () => {
    const take = await mount()
    await record(take)

    expect(mockAudio.recorders[0].hasRecorded).toBe(true)
    expect(mockAudio.asked).toBe(0)
    await take.unmount()
  })

  it('does not ask for the microphone after the take was cancelled', async () => {
    const permission = gate()
    mockAudio.permissionGate = permission.promise
    mockAudio.isAllowed = false
    const take = await mount()
    await act(async () => {
      void take.result.current.start()
    })
    await settle()
    await act(async () => {
      void take.result.current.stopTake('cancel')
    })
    permission.open()
    await settle()

    expect(mockAudio.asked).toBe(0)
    expect(mockAudio.recorders).toHaveLength(0)
    await take.unmount()
  })

  it('asks for the microphone while it is not allowed, and records once it is', async () => {
    mockAudio.isAllowed = false
    const take = await mount()
    await record(take)

    expect(mockAudio.asked).toBe(1)
    expect(mockAudio.recorders[0].hasRecorded).toBe(true)
    await take.unmount()
  })

  it('records nothing and says so when the microphone is refused', async () => {
    mockAudio.isAllowed = false
    mockAudio.isAllowedOnceAsked = false
    const onPermissionDenied = jest.fn()
    const take = await mount({ onPermissionDenied })
    await record(take)

    expect(onPermissionDenied).toHaveBeenCalledTimes(1)
    expect(mockAudio.recorders).toHaveLength(0)
    await take.unmount()
  })

  it('never starts recording when the take is cancelled while the recorder is still starting', async () => {
    const take = await mount()
    const prepare = gate()
    mockAudio.prepareGate = prepare.promise

    await act(async () => {
      void take.result.current.start()
    })
    await settle()
    await act(async () => {
      void take.result.current.stopTake('cancel')
    })
    prepare.open()
    await settle()

    expect(mockAudio.recorders[0].hasRecorded).toBe(false)
    expect(mockAudio.recorders[0].isReleased).toBe(true)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    expect(mockAudio.modes).toEqual([true, false])
    await take.unmount()
  })

  it('does not send a take cancelled while its file is still being written', async () => {
    const take = await mount()
    await record(take)
    const stop = gate()
    mockAudio.stopGate = stop.promise

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await act(async () => {
      take.ref.current?.cancel()
    })
    stop.open()
    await settle()

    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onError).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })

  it('does not send, and cleans up, when unmounted while the take is being written', async () => {
    const take = await mount()
    await record(take)
    const stop = gate()
    mockAudio.stopGate = stop.promise

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await take.unmount()
    stop.open()
    await settle()

    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    expect(mockAudio.recorders[0].isReleased).toBe(true)
    expect(mockAudio.modes).toEqual([true, false])
  })

  it('stops the recorder and drops the take when unmounted mid-recording', async () => {
    const take = await mount()
    await record(take)

    await take.unmount()
    await settle()

    expect(mockAudio.recorders[0].isStopped).toBe(true)
    expect(mockAudio.recorders[0].isReleased).toBe(true)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    expect(mockAudio.modes).toEqual([true, false])
  })

  it('drops a take that is too short and tells the app', async () => {
    const take = await mount()
    await record(take, 300)

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await settle()

    expect(take.onTooShort).toHaveBeenCalledTimes(1)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })

  it('records a take started while the one before it is still being sent', async () => {
    const take = await mount()
    await record(take)
    const stop = gate()
    mockAudio.stopGate = stop.promise

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await act(async () => {
      void take.result.current.start()
    })
    expect(mockAudio.recorders).toHaveLength(1)

    stop.open()
    mockAudio.stopGate = null
    await settle()
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    expect(mockAudio.recorders).toHaveLength(2)
    expect(mockAudio.recorders[1].hasRecorded).toBe(true)
    // The first take's session is handed back before the second one takes it.
    expect(mockAudio.modes).toEqual([true, false, true])
    await take.unmount()
    await settle()
  })

  it('cancelling a take that has not started yet leaves the one being sent alone', async () => {
    const take = await mount()
    await record(take)
    const stop = gate()
    mockAudio.stopGate = stop.promise

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await act(async () => {
      void take.result.current.start()
    })
    await act(async () => {
      void take.result.current.stopTake('cancel')
    })
    stop.open()
    await settle()
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    expect(take.onSend).toHaveBeenCalledWith({ audio: 'file:///cache/take-1.m4a', duration: 2 }, false)
    expect(mockAudio.recorders).toHaveLength(1)
    await take.unmount()
  })

  it('keeps a take whose recorder has not reported recording yet, as Android does at first', async () => {
    const take = await mount()
    await record(take)
    // Android's recorder says `isRecording: false` for its first ticks.
    mockAudio.recorders[0].status.isRecording = false
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 250))
    })
    expect(take.result.current.phase).toBe('recording')

    mockAudio.recorders[0].status.isRecording = true
    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    await take.unmount()
  })

  it('records a take through the brief background state Android reports while it starts', async () => {
    const listeners: ((state: string) => void)[] = []
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, listener: (state: string) => void) => {
      listeners.push(listener)
      return { remove: () => {} }
    }) as unknown as typeof AppState.addEventListener)
    const take = await mount()
    const prepare = gate()
    mockAudio.prepareGate = prepare.promise

    await act(async () => {
      void take.result.current.start()
    })
    await settle()
    // The permission prompt sends the app to the background and back while the recorder starts.
    await act(async () => {
      listeners.forEach(listener => listener('background'))
      listeners.forEach(listener => listener('active'))
    })
    prepare.open()
    await settle()
    now += 2000

    expect(mockAudio.recorders[0].hasRecorded).toBe(true)
    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    await take.unmount()
  })

  it('keeps a take the system paused as a paused take instead of dropping it', async () => {
    const take = await mount()
    await record(take)
    // The recorder has been seen recording.
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 150))
    })

    // A phone call, or the app going to the background: expo-audio pauses the recorder.
    mockAudio.recorders[0].status.isRecording = false
    await act(async () => {
      await new Promise<void>(resolve => setTimeout(resolve, 250))
    })
    await settle()

    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).not.toHaveBeenCalled()
    expect(take.result.current.phase).toBe('preview')
    expect(take.result.current.preview?.uri).toBe('file:///cache/take-1.m4a')

    await act(async () => {
      void take.result.current.sendPreview()
    })
    await settle()

    expect(take.onSend).toHaveBeenCalledTimes(1)
    expect(take.onDiscardRecording).not.toHaveBeenCalled()
    await take.unmount()
  })

  it('drops the take and reports the error when the recorder fails', async () => {
    const take = await mount()
    await record(take)

    await act(async () => {
      mockAudio.recorders[0].listener?.({ hasError: true, error: 'Media services were reset by the system' })
    })
    await settle()

    expect(take.onError).toHaveBeenCalledTimes(1)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.result.current.phase).toBe('idle')
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })

  it('deletes a cancelled paused take', async () => {
    const take = await mount()
    await record(take)

    await act(async () => {
      void take.result.current.stopTake('preview')
    })
    await settle()
    expect(take.result.current.phase).toBe('preview')

    await act(async () => {
      take.ref.current?.cancel()
    })
    await settle()

    expect(take.result.current.phase).toBe('idle')
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })

  /** Lets the recorder's 100ms tick run a couple of times. */
  const tick = () => act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 250))
  })

  it('sends the metered levels as the waveform and preserves fractional seconds', async () => {
    const take = await mount()
    await record(take, 2600)
    await tick()

    await act(async () => {
      void take.result.current.stopTake('send')
    })
    await settle()

    const [[message]] = take.onSend.mock.calls
    expect(message.duration).toBe(2.6)
    expect(message.waveform.length).toBeGreaterThan(0)
    expect(message.waveform.every((level: number) => level > 0 && level <= 1)).toBe(true)
    await take.unmount()
  })

  it('builds the sent message from the take: at most 100 levels, view-once only when set', () => {
    const levels = Array.from({ length: 250 }, (_, i) => (i % 10) / 10)
    const message = voiceMessageFields('file:///a.m4a', 1499, levels, true)
    expect(message).toMatchObject({ audio: 'file:///a.m4a', duration: 1.499, isViewOnce: true })
    expect(message.waveform).toHaveLength(100)
    expect(voiceMessageFields('file:///a.m4a', 4000, [], false)).toEqual({ audio: 'file:///a.m4a', duration: 4 })
  })

  it('does not start a take while the app keeps the audio session', async () => {
    const take = await mount({ canUseAudioSession: () => false })
    await record(take)

    expect(mockAudio.recorders).toHaveLength(0)
    expect(mockAudio.modes).toEqual([])
    expect(take.result.current.phase).toBe('idle')
    await take.unmount()
  })

  it('drops the take in progress when the app takes the audio session back', async () => {
    let isAllowed = true
    const take = await mount({ canUseAudioSession: () => isAllowed })
    await record(take)
    expect(mockAudio.recorders[0].hasRecorded).toBe(true)

    isAllowed = false
    await tick()
    await settle()

    expect(mockAudio.recorders[0].isStopped).toBe(true)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    expect(take.result.current.phase).toBe('idle')
    expect(mockAudio.modes).toEqual([true, false])
    await take.unmount()
  })

  it('drops a released take the app vetoes while its file is being written', async () => {
    let isAllowed = true
    const take = await mount({ canUseAudioSession: () => isAllowed })
    await record(take)

    const stopping = gate()
    mockAudio.stopGate = stopping.promise
    await act(async () => {
      void take.result.current.stopTake('send')
    })
    isAllowed = false
    stopping.open()
    await settle()

    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })

  it('stops into the paused preview at the limit with isPreviewAtLimitEnabled, and sends without it', async () => {
    const previewed = await mount({ maxDurationMs: 5000, isPreviewAtLimitEnabled: true })
    await record(previewed, 6000)
    await tick()
    await settle()

    expect(previewed.onSend).not.toHaveBeenCalled()
    expect(previewed.result.current.phase).toBe('preview')
    expect(previewed.result.current.preview?.uri).toBe('file:///cache/take-1.m4a')
    await previewed.unmount()

    const sent = await mount({ maxDurationMs: 5000 })
    await record(sent, 6000)
    await tick()
    await settle()

    expect(sent.onSend).toHaveBeenCalledTimes(1)
    expect(sent.result.current.phase).toBe('idle')
    await sent.unmount()
  })

  /** Records two seconds and pauses them into the preview. */
  const recordPaused = async (take: Take) => {
    await record(take)
    await act(async () => {
      void take.result.current.stopTake('preview')
    })
    await settle()
    expect(take.result.current.phase).toBe('preview')
  }

  it('goes back to the paused take when resuming it fails', async () => {
    const take = await mount()
    await recordPaused(take)

    // Cutting the take on a resume has been agreed to; then another app holds the microphone.
    confirmTrimOnResume()
    mockAudio.prepareError = new Error('The microphone is busy')
    await act(async () => {
      take.ref.current?.trim(0, 0.5)
      take.result.current.resume()
    })
    await settle()

    expect(take.onError).toHaveBeenCalledTimes(1)
    expect(take.result.current.phase).toBe('preview')
    expect(take.onDiscardRecording).not.toHaveBeenCalledWith('file:///cache/take-1.m4a')
    expect(mockAudio.modes).toEqual([true, false, true, false])

    // All of it is still there, the part cut for the resume included.
    await act(async () => {
      void take.result.current.sendPreview()
    })
    await settle()
    expect(take.onSend).toHaveBeenCalledWith({ audio: 'file:///cache/take-1.m4a', duration: 2 }, false)
    await take.unmount()
  })

  it('drops the paused take when it is cancelled while it is being resumed', async () => {
    const take = await mount()
    await recordPaused(take)

    const prepare = gate()
    mockAudio.prepareGate = prepare.promise
    await act(async () => {
      take.result.current.resume()
    })
    await settle()
    await act(async () => {
      take.ref.current?.cancel()
    })
    prepare.open()
    await settle()

    expect(take.result.current.phase).toBe('idle')
    expect(take.onDiscardRecording).toHaveBeenCalledWith('file:///cache/take-1.m4a')
    await take.unmount()
  })
  it('goes back to the paused take when its trimmed file cannot be written', async () => {
    const take = await mount()
    await recordPaused(take)

    // There is no decoder here, so cutting the file fails.
    await act(async () => {
      take.ref.current?.trim(0.2, 0.8)
      void take.result.current.sendPreview()
    })
    await settle()

    expect(take.onError).toHaveBeenCalledTimes(1)
    expect(take.onSend).not.toHaveBeenCalled()
    expect(take.result.current.phase).toBe('preview')
    expect(take.onDiscardRecording).not.toHaveBeenCalled()

    await act(async () => {
      void take.result.current.sendPreview()
    })
    await settle()
    expect(take.onSend).toHaveBeenCalledWith({ audio: 'file:///cache/take-1.m4a', duration: 2 }, false)
    await take.unmount()
  })

  it('records each clip to the file name the app gives', async () => {
    let count = 0
    const take = await mount({ recordingFileName: () => `note-${++count}` })
    await record(take)
    expect(mockAudio.prepared[0]).toMatchObject({ fileName: 'note-1' })

    await act(async () => {
      void take.result.current.stopTake('cancel')
    })
    await settle()

    const plain = await mount()
    await record(plain)
    expect(mockAudio.prepared[1].fileName).toBeUndefined()
    await take.unmount()
    await plain.unmount()
  })

  describe('ends in a composer', () => {
    const inComposer = async (props?: Partial<React.ComponentProps<typeof InputToolbar>>) => {
      const onSend = jest.fn()
      const toolbar = (text: string) => <InputToolbar text={text} {...props} {...{ onSend }} />
      const { rerender } = await render(toolbar(''))
      const finger = createGestureController('record-hold')
      await act(async () => {
        finger.begin()
        finger.activate()
      })
      await settle()
      now += 2000
      const stop = gate()
      mockAudio.stopGate = stop.promise
      return {
        onSend,
        setText: (text: string) => rerender(toolbar(text)),
        lift: async () => {
          await act(async () => {
            finger.end()
          })
          await settle()
          expect(onSend).not.toHaveBeenCalled()
        },
        writeFile: async () => {
          stop.open()
          await settle()
        },
      }
    }
    const note = expect.objectContaining({ audio: 'file:///cache/take-1.m4a', duration: 2 })

    // Typed on the keyboard under a locked take, or a draft the app restores as the take ends.
    it('and is sent when its text calls for the send button before the file is written', async () => {
      const { onSend, setText, lift, writeFile } = await inComposer({ videoRecording: false })
      await setText('hello')
      await lift()
      await writeFile()

      expect(onSend).toHaveBeenCalledWith(note, false)
      expect(screen.queryByLabelText('Hold to record audio.')).toBeNull()
    })

    it('and is sent when a tap would switch to video before the file is written', async () => {
      const { onSend, lift, writeFile } = await inComposer({ videoRecording: true })
      await lift()
      const tap = createGestureController('record-tap')
      await act(async () => {
        tap.begin()
        tap.activate()
        tap.end()
      })
      await act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 100))
      })
      await writeFile()

      expect(onSend).toHaveBeenCalledWith(note, false)
    })
  })
})
