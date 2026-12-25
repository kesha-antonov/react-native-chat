import React, { useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'

import { useLabels } from '../../hooks/useLabels'
import { discardRecording } from '../discardRecording'
import { stopAllPlayback } from '../mediaPlayback'
import { RecordButtonPhase } from '../RecordButton'
import { createRecordingMeter, RecordingMeterContext } from '../recordingMeter'
import { clipsDuration, clipsLevels, createClip, isVoiceTrimAvailable, renderClips, VoiceClip } from '../voiceEditing'
import { CANCEL_ARMED_PROGRESS, DEFAULT_MIN_DURATION_MS, IDLE_STATE, LEVEL_HISTORY, MIN_CLIP_MS } from './constants'
import { acquireAudioSession, expoAudio, normalizeMetering, releaseAudioSession, releaseRecorder, stopRecorderQuietly, voiceMessageFields } from './recorder'
import { PausedTake, PendingFinish, VoiceMessageInputHandle, VoiceMessageInputProps, VoiceRecordingPreview } from './types'
import { useLazyRecorder } from './useLazyRecorder'
import { useStateReport } from './useStateReport'
import { useTakePreviewActions } from './useTakePreviewActions'

type UseVoiceTakeOptions = Pick<VoiceMessageInputProps, 'config' | 'onSend' | 'onStateChange'>

/**
 * The voice take's state machine: recording, locked, paused into a preview,
 * resumed, and finally sent or dropped. Owns the recorder, its 100ms tick
 * into the recording meter, and what `onStateChange` reports.
 */
export function useVoiceTake (
  { config, onSend, onStateChange }: UseVoiceTakeOptions,
  ref: React.Ref<VoiceMessageInputHandle>
) {
  const { recorderOptions, recorderRef, getRecorder } = useLazyRecorder()
  const labels = useLabels()

  const [isRecording, setIsRecording] = useState(false)
  const [isLocked, setIsLocked] = useState(false)
  const [cancelArmed, setCancelArmed] = useState(false)
  // The running time and loudness tick ten times a second, so they go to the meter's stores
  // (the composer's, inside one) instead of state: a tick re-renders the timer alone.
  const contextMeter = useContext(RecordingMeterContext)
  const [ownMeter] = useState(createRecordingMeter)
  const meter = contextMeter ?? ownMeter
  // The recent levels, oldest first, for `onStateChange`.
  const levelsRef = useRef<number[]>([])
  const [preview, setPreview] = useState<VoiceRecordingPreview | null>(null)
  // Between the resume tap and the recorder going live, so the bar and the
  // button stay on the locked take instead of flashing the idle composer.
  const [isResuming, setIsResuming] = useState(false)
  // While a paused take is being joined into its preview file, which takes
  // a moment once it has been trimmed, so the bar stays put meanwhile.
  const [isJoining, setIsJoining] = useState(false)
  // From the release of a take until `onSend` has it, while the bar has long moved on.
  const [isSending, setIsSending] = useState(false)
  // View-once: off at the start of a take but kept across its
  // pauses and resumes, read when it is sent.
  const [isViewOnce, setIsViewOnce] = useState(false)
  const isViewOnceRef = useRef(false)
  useLayoutEffect(() => {
    isViewOnceRef.current = isViewOnce
  })
  const toggleViewOnce = useCallback(() => setIsViewOnce(current => !current), [])

  const startedAtRef = useRef(0)
  const isRecordingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // Every amplitude of the clip being recorded, for the preview's waveform.
  const allLevelsRef = useRef<number[]>([])
  // The take so far: one clip per stretch between resumes.
  const clipsRef = useRef<VoiceClip[]>([])
  // What the clips before the live one add to the timer.
  const baseElapsedRef = useRef(0)
  // The preview's trim handles, read when the take is resumed or sent.
  const trimRef = useRef({ start: 0, end: 1 })
  // The paused take a resume started from, to go back to if the recorder does not start.
  const pausedRef = useRef<PausedTake | null>(null)
  // `start` is async (permission -> audio mode -> prepare), so a quick tap can
  // release the gesture before the recorder is live. These two refs let the
  // release be remembered and applied once `start` finishes, instead of being
  // dropped and leaving a recording nothing can stop.
  const startingRef = useRef(false)
  const pendingFinishRef = useRef<PendingFinish>(null)
  // A `start` that is waiting for the take before it to finish stopping.
  const queuedRef = useRef(false)

  const mountedRef = useRef(false)
  // The start, stop or send in flight. One runs at a time: they share the recorder and the
  // audio session, and a second one started in between would hand either over half done.
  const workRef = useRef<Promise<void> | null>(null)
  // Set when the take is dropped, so work still awaiting natives ends without sending it.
  const cancelledRef = useRef(false)
  const statusListenerRef = useRef<{ remove: () => void } | null>(null)
  const releaseSessionRef = useRef<(() => Promise<void>) | null>(null)
  // Every file this take has written and not handed to `onSend`; what is left is deleted.
  const filesRef = useRef(new Set<string>())
  const onStateChangeRef = useRef(onStateChange)
  useLayoutEffect(() => {
    onStateChangeRef.current = onStateChange
  })

  const discardFiles = useCallback((keep: string[] = []) => {
    for (const uri of filesRef.current)
      if (!keep.includes(uri)) {
        filesRef.current.delete(uri)
        void discardRecording(uri, config?.onDiscardRecording)
      }
  }, [config?.onDiscardRecording])
  const discardFilesRef = useRef(discardFiles)
  useLayoutEffect(() => {
    discardFilesRef.current = discardFiles
  })

  /** Hands the audio session back, once per take however many paths get here. */
  const releaseSession = useCallback(async () => {
    const release = releaseSessionRef.current
    releaseSessionRef.current = null
    await release?.()
  }, [])

  const configRef = useRef(config)
  useLayoutEffect(() => {
    configRef.current = config
  })
  /** The app's veto (`canUseAudioSession`), asked before and during a take. */
  const canUseSession = useCallback(() => configRef.current?.canUseAudioSession?.() !== false, [])

  const minDurationMs = config?.minDurationMs ?? DEFAULT_MIN_DURATION_MS
  const maxDurationMs = config?.maxDurationMs ?? 600000

  const isActive = isRecording || isResuming || isJoining
  useStateReport({ onStateChange, isActive, isSending, isLocked, cancelArmed, preview, meter, levelsRef })

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  /** Reads and clears the deferred release, in its own scope so that clearing it
   * inside `start` doesn't narrow the ref to `null` for the later read. */
  const takePendingFinish = useCallback((): PendingFinish => {
    const pending = pendingFinishRef.current
    pendingFinishRef.current = null
    return pending
  }, [])

  /**
   * Stops the recorder and decides what the take becomes: sent, kept for a
   * preview, or dropped (cancelled, or too short).
   */
  const stopTake = useCallback(async (outcome: 'send' | 'cancel' | 'preview') => {
    // The hold this release ends has not started yet: it waits for the take before it, which
    // this must not touch. `start` reads the release when its turn comes.
    if (queuedRef.current) {
      if (outcome !== 'preview')
        pendingFinishRef.current = { cancelled: outcome === 'cancel' }
      return
    }

    if (outcome === 'cancel') {
      cancelledRef.current = true
      setPreview(null)
    }
    if (!isRecordingRef.current) {
      // A release that lands while `start` is still awaiting natives: remember
      // it so `start` can apply it the moment the recorder is actually live.
      if (startingRef.current && outcome !== 'preview')
        pendingFinishRef.current = { cancelled: outcome === 'cancel' }
      if (!workRef.current && outcome === 'cancel') {
        clipsRef.current = []
        discardFiles()
      }
      return
    }

    isRecordingRef.current = false
    const duration = Date.now() - startedAtRef.current
    clearTimer()
    setIsRecording(false)
    setCancelArmed(false)
    setIsSending(outcome === 'send')
    if (outcome === 'preview')
      setIsJoining(true)
    else
      setIsLocked(false)

    // The files the paused take still needs; everything else it wrote is deleted.
    let kept: string[] = []
    // A promise chain rather than try/finally, which the compiler cannot lower: the cleanup
    // still runs after every outcome, the early returns and a throwing `onError` included.
    const work = (async () => {
      const recorder = getRecorder()
      // After a media services reset the recorder holds a new, empty file.
      if (recorder.getStatus?.()?.mediaServicesDidReset)
        cancelledRef.current = true
      let recordedUri: string | null = null
      await Promise.resolve().then(() => recorder.stop()).finally(() => {
        statusListenerRef.current?.remove()
        statusListenerRef.current = null
        recordedUri = recorder.uri
        if (recordedUri)
          filesRef.current.add(recordedUri)
        if (recorderRef.current === recorder) {
          recorderRef.current = null
          releaseRecorder(recorder)
        }
      })
      const uri = recordedUri
      // The app took the session back (`canUseAudioSession`): the take is dropped, not sent.
      if (!canUseSession())
        cancelledRef.current = true
      if (cancelledRef.current || !mountedRef.current || !uri)
        return

      // Pausing a take that is too short drops it too (`toggleRecordingPause`).
      const earlier = clipsRef.current
      if (!earlier.length && (duration <= minDurationMs || duration < MIN_CLIP_MS)) {
        config?.onTooShort?.()
        return
      }

      const clips = duration >= MIN_CLIP_MS
        ? [...earlier, createClip(uri, duration, allLevelsRef.current)]
        : earlier
      // A paused take is joined into one file right away,
      // so the preview plays exactly what would be sent.
      const joined = await renderClips(clips)
      filesRef.current.add(joined)
      if (!canUseSession())
        cancelledRef.current = true
      if (cancelledRef.current || !mountedRef.current)
        return

      const durationMs = clipsDuration(clips)
      if (outcome === 'preview') {
        kept = [joined, ...clips.map(clip => clip.uri)]
        clipsRef.current = clips
        trimRef.current = { start: 0, end: 1 }
        setPreview({ uri: joined, durationMs, levels: clipsLevels(clips), isTrimmable: isVoiceTrimAvailable() })
        return
      }

      if (onSend) {
        filesRef.current.delete(joined)
        onSend(voiceMessageFields(joined, durationMs, clipsLevels(clips), isViewOnceRef.current), false)
      }
    })()
      .catch(error => {
        if (mountedRef.current && !cancelledRef.current)
          config?.onError?.(error)
      })
      .finally(async () => {
        if (cancelledRef.current || !mountedRef.current)
          kept = []
        if (!kept.length)
          clipsRef.current = []
        discardFiles(kept)
        if (mountedRef.current) {
          setIsJoining(false)
          setIsSending(false)
          setIsLocked(false)
        }
        // Last, and after the bar has moved on: switching the session back can take a while
        // on iOS. `workRef` stays set until it has, so the next take starts on a settled session.
        await releaseSession()
        workRef.current = null
      })
    workRef.current = work
    await work.catch(() => {})
  }, [getRecorder, minDurationMs, onSend, config, clearTimer, discardFiles, recorderRef, releaseSession, canUseSession])

  const stopTakeRef = useRef(stopTake)
  useLayoutEffect(() => {
    stopTakeRef.current = stopTake
  })

  /**
   * The recorder stopped on its own and what it holds cannot be trusted (a recorder error, a
   * media services reset): the take is dropped and the app is told why.
   */
  const failTake = useCallback((error: unknown) => {
    if (!isRecordingRef.current)
      return

    void stopTakeRef.current('cancel')
    config?.onError?.(error)
  }, [config])

  /** Starts a take, or with `isResume` a new clip of the paused one. */
  const start = useCallback(async (isResume = false) => {
    if (!mountedRef.current || AppState.currentState === 'background' || isRecordingRef.current || startingRef.current)
      return

    if (!canUseSession()) {
      setIsResuming(false)
      setIsLocked(false)
      return
    }

    startingRef.current = true
    pendingFinishRef.current = null

    // The take before this one may still be writing its file and handing the session back
    // (a note sent and the next one started right away). Wait for it rather than drop the hold.
    const previous = workRef.current
    if (previous) {
      queuedRef.current = true
      await previous.catch(() => {})
      queuedRef.current = false

      const released = takePendingFinish()
      if (released || !mountedRef.current || AppState.currentState === 'background' || !canUseSession()) {
        startingRef.current = false
        if (mountedRef.current) {
          setIsResuming(false)
          // Released before anything was recorded, the same as a quick tap.
          if (released && !released.cancelled)
            config?.onTooShort?.()
        }
        return
      }
    }

    cancelledRef.current = false
    if (!isResume) {
      clipsRef.current = []
      discardFiles()
      setIsViewOnce(false)
    }
    baseElapsedRef.current = clipsDuration(clipsRef.current)
    setPreview(null)

    // Recording takes the audio over: pause whatever note is
    // playing so it does not bleed into the take.
    stopAllPlayback()

    // A promise chain rather than try/finally, which the compiler cannot lower.
    const isCurrent = () => {
      if (!canUseSession())
        cancelledRef.current = true
      return mountedRef.current && !cancelledRef.current
    }
    const work = (async () => {
      // Asked for only while it is not granted: on Android asking opens a window of the system's in any
      // case, and as that takes the focus the keyboard goes away and comes back.
      const known = await expoAudio.AudioModule.getRecordingPermissionsAsync?.()
      if (!isCurrent())
        return
      const permission = known?.granted ? known : await expoAudio.AudioModule.requestRecordingPermissionsAsync()
      if (!isCurrent())
        return
      if (!permission?.granted) {
        config?.onPermissionDenied?.()
        return
      }

      const onAudioSessionChange = configRef.current?.onAudioSessionChange
      const sessionReady = acquireAudioSession()
      releaseSessionRef.current = async () => {
        await releaseAudioSession(() => configRef.current?.canReleaseAudioSession?.() !== false)
        onAudioSessionChange?.(false)
      }
      onAudioSessionChange?.(true)
      await sessionReady
      if (!isCurrent())
        return
      // Passing the options makes iOS build a new recorder, and so a new file.
      // Without them it reuses the last one and a resumed clip overwrites the
      // clip before it (Android makes a new file either way).
      const recorder = getRecorder()
      const fileName = configRef.current?.recordingFileName?.()
      await Promise.resolve().then(() => recorder.prepareToRecordAsync(fileName ? { ...recorderOptions, fileName } : recorderOptions)).finally(() => {
        if (recorder.uri)
          filesRef.current.add(recorder.uri)
      })

      // The component may have unmounted while we were awaiting natives, or the app gone to the
      // background, where nothing is recorded.
      if (!isCurrent() || AppState.currentState === 'background') {
        await stopRecorderQuietly(recorder)
        if (recorder.uri)
          filesRef.current.add(recorder.uri)
        return
      }

      statusListenerRef.current = recorder.addListener?.('recordingStatusUpdate', (status: { hasError?: boolean, error?: string | null, mediaServicesDidReset?: boolean }) => {
        if (status.hasError || status.mediaServicesDidReset)
          failTake(new Error(status.error ?? 'Recording interrupted'))
      }) ?? null
      recorder.record()

      startedAtRef.current = Date.now()
      isRecordingRef.current = true
      allLevelsRef.current = []
      levelsRef.current = []
      meter.level.set(0)
      meter.elapsed.set(baseElapsedRef.current)
      setIsRecording(true)

      clearTimer()
      // On Android the recorder reports `isRecording: false` for its first ticks, until it has
      // started: only a recorder seen recording can have been paused by the system.
      let hasRecorded = false
      // 100ms drives the tenths in the timer and the halo smoothly
      // enough while staying cheap.
      timerRef.current = setInterval(() => {
        if (!canUseSession()) {
          void stopTakeRef.current('cancel')
          return
        }
        const ms = baseElapsedRef.current + Date.now() - startedAtRef.current

        // The halo tracks real loudness rather than pulsing on a fixed loop.
        const status = recorder.getStatus?.()
        if (status?.mediaServicesDidReset) {
          failTake(new Error('Recording interrupted'))
          return
        }
        // expo-audio pauses the recorder for a phone call, Siri or the app going to the
        // background. What was recorded is intact: keep it as a paused take, to send or resume.
        if (status?.isRecording) {
          hasRecorded = true
        } else if (status?.isRecording === false && hasRecorded) {
          void stopTakeRef.current('preview')
          return
        }
        const next = normalizeMetering(status?.metering)
        allLevelsRef.current.push(next)
        const previous = levelsRef.current
        const kept = previous.length >= LEVEL_HISTORY
          ? previous.slice(previous.length - LEVEL_HISTORY + 1)
          : previous
        levelsRef.current = [...kept, next]
        meter.level.set(next)
        meter.elapsed.set(ms)

        if (ms >= maxDurationMs)
          stopTakeRef.current(configRef.current?.isPreviewAtLimitEnabled ? 'preview' : 'send')
      }, 100)
    })()
      .catch(error => {
        if (isCurrent())
          config?.onError?.(error)
      })
      .finally(async () => {
        if (!isRecordingRef.current) {
          statusListenerRef.current?.remove()
          statusListenerRef.current = null
          const recorder = recorderRef.current
          if (recorder) {
            recorderRef.current = null
            if (recorder.uri)
              filesRef.current.add(recorder.uri)
            releaseRecorder(recorder)
          }
          // Nothing was added to a paused take, so its audio is as good as before the resume.
          const paused = isResume && !cancelledRef.current ? pausedRef.current : null
          clipsRef.current = paused?.clips ?? []
          discardFiles(paused ? [paused.preview.uri, ...paused.clips.map(clip => clip.uri)] : [])
          await releaseSession()
          // Cancelled while the session was being handed back.
          if (paused && cancelledRef.current) {
            clipsRef.current = []
            discardFiles()
          } else if (paused && mountedRef.current) {
            setPreview(paused.preview)
          }
        }
        pausedRef.current = null
        startingRef.current = false
        workRef.current = null
        if (mountedRef.current) {
          setIsResuming(false)
          if (!isRecordingRef.current)
            setIsLocked(false)
          // Apply a release that arrived while we were starting up. Without this
          // a quick tap leaves a live recording with no control to end it.
          const pending = takePendingFinish()
          if (pending && !cancelledRef.current)
            void stopTakeRef.current('send')
        }
      })
    workRef.current = work
    await work.catch(() => {})
  }, [getRecorder, recorderOptions, config, clearTimer, maxDurationMs, takePendingFinish, meter, discardFiles, recorderRef, releaseSession, failTake, canUseSession])

  // Tear the recorder down with the component: without this the mic stays hot
  // (and the iOS recording indicator lit) after navigating away mid-recording,
  // and the toolbar is left showing a frozen recording bar.

  useLayoutEffect(() => {
    mountedRef.current = true
    const files = filesRef.current
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'background')
        return

      // The recorder is paused in the background, so a live take ends here, kept as a paused
      // one. A take already released to send goes on being sent. A take that is still starting
      // is left to `start`, which looks at the app's state once the recorder is ready: Android
      // reports "background" for a moment while the permission is asked for.
      if (isRecordingRef.current)
        void stopTakeRef.current('preview')
    })
    return () => {
      subscription?.remove()
      mountedRef.current = false
      cancelledRef.current = true
      clearTimer()
      statusListenerRef.current?.remove()
      statusListenerRef.current = null
      const recorder = recorderRef.current
      const wasRecording = isRecordingRef.current
      const work = workRef.current
      recorderRef.current = null
      void Promise.resolve(work).finally(async () => {
        if (recorder) {
          if (wasRecording)
            await stopRecorderQuietly(recorder)
          if (recorder.uri && !work)
            files.add(recorder.uri)
          releaseRecorder(recorder)
        }
        const release = releaseSessionRef.current
        releaseSessionRef.current = null
        await release?.()
        discardFilesRef.current()
      }).catch(() => {})
      isRecordingRef.current = false
      onStateChangeRef.current?.(IDLE_STATE)
    }
  }, [clearTimer, recorderRef])

  const { sendPreview, resume } = useTakePreviewActions({
    ref,
    config,
    onSend,
    labels,
    meter,
    preview,
    setPreview,
    setIsSending,
    setIsLocked,
    setIsResuming,
    clipsRef,
    trimRef,
    pausedRef,
    isViewOnceRef,
    start,
    stopTake,
    workRef,
    mountedRef,
    cancelledRef,
    filesRef,
    discardFiles,
  })

  const onSlideProgress = useCallback((progress: number) => {
    setCancelArmed(progress < CANCEL_ARMED_PROGRESS)
  }, [])

  const phase: RecordButtonPhase = preview
    ? 'preview'
    : isActive
      ? (isLocked ? 'locked' : 'recording')
      : 'idle'

  return {
    phase,
    meter,
    labels,
    preview,
    isViewOnce,
    toggleViewOnce,
    start,
    stopTake,
    setIsLocked,
    resume,
    sendPreview,
    onSlideProgress,
  }
}
