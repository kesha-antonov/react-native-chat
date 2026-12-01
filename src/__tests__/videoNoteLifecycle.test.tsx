import React, { useLayoutEffect } from 'react'
import { act, render } from '@testing-library/react-native'

import { VideoNoteSession, useVideoNoteSession } from '../components/VideoNoteCapture'
import { RecordingCallbacks, VideoNoteRecorderController, createVideoNoteRecorder } from '../components/visionCamera'
import { VideoRecordingProps } from '../Models'

// What the camera view was last rendered with: the session hands it the ref it records through
// and the callback that says the camera is up.
const mockCamera = {
  props: null as null | {
    cameraRef: React.RefObject<VideoNoteRecorderController | null>
    onReady: () => void
  },
}

jest.mock('../components/visionCamera', () => ({
  ...jest.requireActual('../components/visionCamera'),
  isVisionCameraAvailable: true,
  getCameraPermissionStatus: () => 'authorized',
  getMicrophonePermissionStatus: () => 'authorized',
}))
jest.mock('../components/VideoNoteCapture/VideoNoteCaptureView', () => ({
  VideoNoteCaptureView: (props: NonNullable<typeof mockCamera.props>) => {
    mockCamera.props = props
    return null
  },
}))
// expo-video is not installed here; the preview needs it, so stand in for both.
jest.mock('../components/VideoNoteCapture/optional', () => ({
  ...jest.requireActual('../components/VideoNoteCapture/optional'),
  canPreview: true,
}))
jest.mock('../components/VideoNoteCapture/VideoNotePreviewView', () => ({
  VideoNotePreviewView: () => null,
}))
jest.mock('../components/VideoNoteCapture/VideoNoteStage', () => ({
  VideoNoteStage: ({ children }: { children: React.ReactNode }) => children,
}))

const settle = () => act(async () => {
  await new Promise<void>(resolve => setImmediate(resolve))
})

describe('createVideoNoteRecorder', () => {
  const createOutput = () => {
    let resolveRecorder: (recorder: unknown) => void = () => {}
    const calls: string[] = []
    const recorder = {
      isRecording: false,
      isPaused: false,
      startRecording: async () => {
        calls.push('start')
        recorder.isRecording = true
      },
      stopRecording: async () => {
        calls.push('stop')
        recorder.isRecording = false
      },
      cancelRecording: async () => {
        calls.push('cancel')
        recorder.isRecording = false
      },
    }
    const videoOutput = {
      createRecorder: () => new Promise(resolve => {
        resolveRecorder = resolve
      }),
    }
    return { videoOutput, calls, ready: () => resolveRecorder(recorder) }
  }
  const callbacks = (): RecordingCallbacks => ({ onRecordingFinished: () => {}, onRecordingError: () => {} })

  it('never starts a take that was cancelled before its recorder was created', async () => {
    const { videoOutput, calls, ready } = createOutput()
    const controller = createVideoNoteRecorder(videoOutput)

    controller.startRecording(callbacks())
    const cancelled = controller.cancelRecording()
    ready()
    await cancelled

    expect(calls).toEqual([])
  })

  it('applies a stop that arrives before the take has started, once it has', async () => {
    const { videoOutput, calls, ready } = createOutput()
    const controller = createVideoNoteRecorder(videoOutput)

    controller.startRecording(callbacks())
    const stopped = controller.stopRecording()
    ready()
    await stopped

    expect(calls).toEqual(['start', 'stop'])
  })

  it('does nothing once the take has ended', async () => {
    const { videoOutput, calls, ready } = createOutput()
    const controller = createVideoNoteRecorder(videoOutput)

    controller.startRecording(callbacks())
    ready()
    await controller.stopRecording()
    await controller.stopRecording()
    await controller.cancelRecording()

    expect(calls).toEqual(['start', 'stop'])
  })
})

describe('round video note session', () => {
  let now = 0
  const holder: { session: VideoNoteSession | null } = { session: null }

  function Harness ({ config, onSend }: { config?: VideoRecordingProps, onSend: jest.Mock }) {
    const session = useVideoNoteSession({ config, onSend })
    useLayoutEffect(() => {
      holder.session = session
    })
    return <>{session.overlay}</>
  }

  const createController = () => {
    const calls: string[] = []
    const takes: RecordingCallbacks[] = []
    const controller: VideoNoteRecorderController = {
      startRecording: take => {
        calls.push('start')
        takes.push(take)
      },
      stopRecording: async () => {
        calls.push('stop')
      },
      cancelRecording: async () => {
        calls.push('cancel')
      },
      pauseRecording: async () => {
        calls.push('pause')
      },
      resumeRecording: async () => {
        calls.push('resume')
      },
    }
    return { controller, calls, takes }
  }

  const session = () => holder.session as VideoNoteSession

  /** Holds the button until the camera is up and recording, then lets `ms` of the take pass. */
  const record = async (controller: VideoNoteRecorderController, ms = 2000) => {
    await act(async () => {
      session().start()
    })
    await act(async () => {
      if (mockCamera.props)
        mockCamera.props.cameraRef.current = controller
      mockCamera.props?.onReady()
    })
    now += ms
  }

  beforeEach(() => {
    holder.session = null
    mockCamera.props = null
    now = 1000000
    jest.spyOn(Date, 'now').mockImplementation(() => now)
  })

  it('records and sends with no videoRecording config, as round notes are on by default', async () => {
    const onSend = jest.fn()
    const { controller, calls, takes } = createController()
    const view = await render(<Harness onSend={onSend} />)

    await record(controller)
    expect(calls).toEqual(['start'])
    expect(session().isCapturing).toBe(true)

    await act(async () => {
      session().finish(false)
    })
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    })

    expect(calls).toEqual(['start', 'stop'])
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend).toHaveBeenCalledWith({ video: 'file:///cache/note.mov', videoNote: true, duration: 2 }, false)
    await view.unmount()
  })

  it('does not send a take cancelled while its file is still being written', async () => {
    const onSend = jest.fn()
    const onDiscardRecording = jest.fn()
    const { controller, calls, takes } = createController()
    const view = await render(<Harness config={{ onDiscardRecording }} onSend={onSend} />)

    await record(controller)
    await act(async () => {
      session().pause?.()
    })
    await act(async () => {
      session().finish(false)
    })
    await act(async () => {
      session().finish(true)
    })
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    })
    await settle()

    expect(calls).toEqual(['start', 'pause', 'stop', 'cancel'])
    expect(onSend).not.toHaveBeenCalled()
    expect(onDiscardRecording).toHaveBeenCalledWith('file:///cache/note.mov')
    await view.unmount()
  })

  it('drops a file that arrives for a cancelled take while the next one records', async () => {
    const onSend = jest.fn()
    const onDiscardRecording = jest.fn()
    const { controller, takes } = createController()
    const view = await render(<Harness config={{ onDiscardRecording }} onSend={onSend} />)

    await record(controller)
    await act(async () => {
      session().finish(true)
    })
    await record(controller)
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/first.mov' })
    })
    await settle()

    expect(onSend).not.toHaveBeenCalled()
    expect(onDiscardRecording).toHaveBeenCalledWith('file:///cache/first.mov')
    expect(session().isCapturing).toBe(true)
    await view.unmount()
  })

  it('cancels the capture when unmounted mid-take, and drops the file it reports', async () => {
    const onSend = jest.fn()
    const onDiscardRecording = jest.fn()
    const { controller, calls, takes } = createController()
    const view = await render(<Harness config={{ onDiscardRecording }} onSend={onSend} />)

    await record(controller)
    await view.unmount()
    takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    await settle()

    expect(calls).toEqual(['start', 'cancel'])
    expect(onSend).not.toHaveBeenCalled()
    expect(onDiscardRecording).toHaveBeenCalledWith('file:///cache/note.mov')
  })

  it('does not send a recording the camera ended on its own', async () => {
    const onSend = jest.fn()
    const onError = jest.fn()
    const onDiscardRecording = jest.fn()
    const { controller, takes } = createController()
    const view = await render(<Harness config={{ onError, onDiscardRecording }} onSend={onSend} />)

    await record(controller)
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    })
    await settle()

    expect(onSend).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledTimes(1)
    expect(onDiscardRecording).toHaveBeenCalledWith('file:///cache/note.mov')
    expect(session().isActive).toBe(false)
    await view.unmount()
  })

  it('drops a take that is too short', async () => {
    const onSend = jest.fn()
    const onTooShort = jest.fn()
    const { controller, calls } = createController()
    const view = await render(<Harness config={{ onTooShort }} onSend={onSend} />)

    await record(controller, 300)
    await act(async () => {
      session().finish(false)
    })

    expect(calls).toEqual(['start', 'cancel'])
    expect(onTooShort).toHaveBeenCalledTimes(1)
    expect(onSend).not.toHaveBeenCalled()
    await view.unmount()
  })

  it('does not open the camera while the app keeps it', async () => {
    const onSend = jest.fn()
    const { controller, calls } = createController()
    const view = await render(<Harness config={{ canUseCapture: () => false }} onSend={onSend} />)

    await record(controller)

    expect(calls).toEqual([])
    expect(session().isActive).toBe(false)
    await view.unmount()
  })

  it('drops the take in progress when the app takes the camera back', async () => {
    let isAllowed = true
    const onSend = jest.fn()
    const onDiscardRecording = jest.fn()
    const { controller, calls, takes } = createController()
    const view = await render(<Harness config={{ canUseCapture: () => isAllowed, onDiscardRecording }} onSend={onSend} />)

    await record(controller)
    isAllowed = false
    await act(async () => {
      session().finish(false)
    })
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    })
    await settle()

    expect(calls).toEqual(['start', 'cancel'])
    expect(onSend).not.toHaveBeenCalled()
    expect(onDiscardRecording).toHaveBeenCalledWith('file:///cache/note.mov')
    expect(session().isActive).toBe(false)
    await view.unmount()
  })

  it('drops the take on the render that says the camera is taken', async () => {
    const onSend = jest.fn()
    const { controller, calls } = createController()
    const view = await render(<Harness config={{ canUseCapture: () => true }} onSend={onSend} />)

    await record(controller)
    await view.rerender(<Harness config={{ canUseCapture: () => false }} onSend={onSend} />)

    expect(calls).toEqual(['start', 'cancel'])
    expect(session().isActive).toBe(false)
    await view.unmount()
  })

  it('stops a released take into the preview with isPreviewBeforeSendEnabled, and sends it from there', async () => {
    const onSend = jest.fn()
    const { controller, calls, takes } = createController()
    const view = await render(<Harness config={{ isPreviewBeforeSendEnabled: true }} onSend={onSend} />)

    await record(controller)
    await act(async () => {
      session().finish(false)
    })
    await act(async () => {
      takes[0].onRecordingFinished({ path: '/cache/note.mov' })
    })

    expect(calls).toEqual(['start', 'stop'])
    expect(onSend).not.toHaveBeenCalled()
    expect(session().buttonPhase).toBe('preview')

    await act(async () => {
      session().send()
    })
    expect(onSend).toHaveBeenCalledWith({ video: 'file:///cache/note.mov', videoNote: true, duration: 2 }, false)
    await view.unmount()
  })

  it('hands the recording quality to the camera view', async () => {
    const { controller } = createController()
    const config = { targetResolution: { width: 480, height: 480 }, targetBitRate: 1000000 }
    const view = await render(<Harness config={config} onSend={jest.fn()} />)

    await record(controller)
    expect(mockCamera.props).toMatchObject(config)
    await view.unmount()
  })
})
