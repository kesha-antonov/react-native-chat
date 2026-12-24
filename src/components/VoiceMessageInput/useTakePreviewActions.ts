import React, { RefObject, useCallback, useImperativeHandle } from 'react'
import { Alert, Platform } from 'react-native'

import { useLabels } from '../../hooks/useLabels'
import { confirmTrimOnResume, shouldConfirmTrimOnResume } from '../recordingFeedback'
import { RecordingMeter } from '../recordingMeter'
import { clipsDuration, clipsLevels, renderClips, trimClips, VoiceClip } from '../voiceEditing'
import { voiceMessageFields } from './recorder'
import { PausedTake, VoiceMessageInputHandle, VoiceMessageInputProps, VoiceRecordingPreview } from './types'

interface UseTakePreviewActionsOptions {
  ref: React.Ref<VoiceMessageInputHandle>
  config: VoiceMessageInputProps['config']
  onSend: VoiceMessageInputProps['onSend']
  labels: ReturnType<typeof useLabels>
  meter: RecordingMeter
  preview: VoiceRecordingPreview | null
  setPreview: (preview: VoiceRecordingPreview | null) => void
  setIsSending: (isSending: boolean) => void
  setIsLocked: (isLocked: boolean) => void
  setIsResuming: (isResuming: boolean) => void
  clipsRef: RefObject<VoiceClip[]>
  trimRef: RefObject<{ start: number, end: number }>
  /** Set by `resume`: what `start` goes back to when the recorder does not start. */
  pausedRef: RefObject<PausedTake | null>
  isViewOnceRef: RefObject<boolean>
  workRef: RefObject<Promise<void> | null>
  mountedRef: RefObject<boolean>
  cancelledRef: RefObject<boolean>
  filesRef: RefObject<Set<string>>
  discardFiles: (keep?: string[]) => void
  start: (isResume?: boolean) => Promise<void>
  stopTake: (outcome: 'send' | 'cancel' | 'preview') => Promise<void>
}

/**
 * What a paused take can do: be cancelled, trimmed, sent or resumed. Also
 * exposes `cancel` and `trim` on the component's handle.
 */
export function useTakePreviewActions ({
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
}: UseTakePreviewActionsOptions) {
  const cancel = useCallback(() => {
    void stopTake('cancel')
  }, [stopTake])

  const trim = useCallback((startFraction: number, endFraction: number) => {
    trimRef.current = { start: startFraction, end: endFraction }
  }, [trimRef])

  useImperativeHandle(ref, () => ({ cancel, trim }), [cancel, trim])

  /** The clips cut down to the preview's trim handles. */
  const trimmedClips = useCallback(() => {
    const { start: from, end: to } = trimRef.current
    const clips = clipsRef.current
    if (from <= 0 && to >= 1)
      return clips

    const total = clipsDuration(clips)
    return trimClips(clips, from * total, to * total)
  }, [clipsRef, trimRef])

  const isTrimmed = useCallback(() => trimRef.current.start > 0 || trimRef.current.end < 1, [trimRef])

  const sendPreview = useCallback(async () => {
    if (!preview || workRef.current || cancelledRef.current || !mountedRef.current || !filesRef.current.has(preview.uri))
      return

    setPreview(null)
    setIsSending(true)
    const paused = clipsRef.current
    const clips = trimmedClips()
    clipsRef.current = []
    let isRendered = false
    let kept: string[] = []
    const work = (isTrimmed() ? renderClips(clips) : Promise.resolve(preview.uri))
      .then(uri => {
        isRendered = true
        filesRef.current.add(uri)
        if (mountedRef.current && !cancelledRef.current && onSend) {
          filesRef.current.delete(uri)
          onSend(voiceMessageFields(uri, clipsDuration(clips), clipsLevels(clips), isViewOnceRef.current), false)
        }
      })
      .catch(error => {
        if (!mountedRef.current || cancelledRef.current)
          return
        // The trimmed file could not be written: the recording itself is intact, so the take
        // goes back to its preview, whole, to be sent again. The handles start over with it.
        if (!isRendered) {
          kept = [preview.uri, ...paused.map(clip => clip.uri)]
          clipsRef.current = paused
          trimRef.current = { start: 0, end: 1 }
          setPreview(preview)
        }
        config?.onError?.(error)
      })
      .finally(() => {
        discardFiles(kept)
        if (mountedRef.current)
          setIsSending(false)
        workRef.current = null
      })
    workRef.current = work
    await work.catch(() => {})
  }, [preview, onSend, config, trimmedClips, clipsRef, trimRef, isTrimmed, isViewOnceRef, setPreview, setIsSending, workRef, mountedRef, cancelledRef, filesRef, discardFiles])

  // Resume: cut the take to the handles, then record onto its end.
  const resume = useCallback(() => {
    const go = () => {
      if (!mountedRef.current || cancelledRef.current || workRef.current || !preview || !filesRef.current.has(preview.uri))
        return
      if (config?.canUseAudioSession?.() === false)
        return
      pausedRef.current = { preview, clips: clipsRef.current }
      clipsRef.current = trimmedClips()
      trimRef.current = { start: 0, end: 1 }
      meter.elapsed.set(clipsDuration(clipsRef.current))
      setIsLocked(true)
      setIsResuming(true)
      start(true)
    }

    // Ask once before a trim throws audio away for good.
    if (isTrimmed() && shouldConfirmTrimOnResume() && Platform.OS !== 'web') {
      Alert.alert(labels.trimRecordingTitle, labels.trimRecordingText, [
        { text: labels.cancel, style: 'cancel' },
        {
          text: labels.ok,
          onPress: () => {
            confirmTrimOnResume()
            go()
          },
        },
      ])
      return
    }

    go()
  }, [labels, config, start, trimmedClips, meter, clipsRef, isTrimmed, setIsLocked, setIsResuming, trimRef, pausedRef, mountedRef, cancelledRef, workRef, preview, filesRef])

  return { sendPreview, resume }
}
