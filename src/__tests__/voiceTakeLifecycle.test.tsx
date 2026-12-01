import React from 'react'
import { act, renderHook } from '@testing-library/react-native'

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
  prepareGate: null as Promise<void> | null,
  stopGate: null as Promise<void> | null,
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

    async prepareToRecordAsync () {
      await mockAudio.prepareGate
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
      requestRecordingPermissionsAsync: async () => ({ granted: true }),
    },
    setAudioModeAsync: async ({ allowsRecording }: { allowsRecording: boolean }) => {
      mockAudio.modes.push(allowsRecording)
    },
  }
}, { virtual: true })

// eslint-disable-next-line import/first
import { VoiceMessageInputHandle } from '../components/VoiceMessageInput'
// eslint-disable-next-line import/first
import { useVoiceTake } from '../components/VoiceMessageInput/useVoiceTake'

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

const mount = async () => {
  const onSend = jest.fn()
  const onDiscardRecording = jest.fn()
  const onError = jest.fn()
  const onTooShort = jest.fn()
  const ref = React.createRef<VoiceMessageInputHandle>()
  const config = { onDiscardRecording, onError, onTooShort }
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
    mockAudio.prepareGate = null
    mockAudio.stopGate = null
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

  it('keeps a take the system paused as a paused take instead of dropping it', async () => {
    const take = await mount()
    await record(take)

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
})
