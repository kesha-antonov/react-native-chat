import { RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSharedValue } from 'react-native-reanimated'

import { IMessage } from '../../Models'
import { downloadWithProgress, isRemoteUri } from '../mediaDownload'
import { releasePlayback } from '../mediaPlayback'
import {
  barCountForWidth,
  levelsFromSamples,
  levelsFromWaveform,
  voiceContentWidth,
  voiceTrackWidth,
} from '../voiceWaveform'
import { bufferDuration, decodeAudio } from './audio'
import { ROW_PADDING_H } from './styles'

interface VoiceSourceOptions {
  uri: string
  position: 'left' | 'right'
  durationProp: number | undefined
  message: IMessage | undefined
  playerId: string
  trackWidth: number
  isTranscribeVisible: boolean
  bufferRef: RefObject<any>
  durationRef: RefObject<number>
  pendingPlayRef: RefObject<number | null>
  startDecodeRef: RefObject<(() => void) | null>
  playFromRef: RefObject<(fraction: number) => void>
  dropSource: () => void
  stopRaf: () => void
  stopRunningSource: () => void
}

/**
 * Gets a note's audio ready to play: fetches a remote file with progress, decodes it, and
 * buckets its samples into as many levels as the measured track has bars.
 */
export const useVoiceSource = ({
  uri,
  position,
  durationProp,
  message,
  playerId,
  trackWidth,
  isTranscribeVisible,
  bufferRef,
  durationRef,
  pendingPlayRef,
  startDecodeRef,
  playFromRef,
  dropSource,
  stopRaf,
  stopRunningSource,
}: VoiceSourceOptions) => {
  const [decodedLevels, setLevels] = useState<number[]>([])
  // Kept as the uri that failed, not a flag: the message can get a working one later (its upload
  // finished, a signed address was renewed), and that one has not failed.
  const [undecodableUri, setUndecodableUri] = useState<string | null>(null)
  const [unfetchedUri, setUnfetchedUri] = useState<string | null>(null)
  const failed = undecodableUri === uri
  const markFailed = useCallback(() => setUndecodableUri(uri), [uri])
  // The voice button while the file is not here yet: the download arrow until it is fetched,
  // the cancel ✕ with a progress ring while it is, then play. A remote note fetches itself, as
  // voice is auto-downloaded; the app can drive it instead with `transfer` / `isDownloadRequired`.
  const transfer = message?.transfer
  const isAppDownloading = transfer?.type === 'download'
  const isDownloadRequired = !!message?.isDownloadRequired
  const [isCancelled, setIsCancelled] = useState(false)
  const [isRequested, setIsRequested] = useState(false)
  const shouldLoad = !isAppDownloading && !isCancelled && unfetchedUri !== uri && (!isDownloadRequired || isRequested)
  const isRemote = isRemoteUri(uri)
  // A remote note opens straight on the ring, without animating in.
  const [isFetching, setIsFetching] = useState(() => isRemote && shouldLoad)
  const downloadProgress = useSharedValue(0)
  const [decodedDuration, setDecodedDuration] = useState(0)
  const [isDecodeDeferred, setIsDecodeDeferred] = useState(false)

  const fullDuration = decodedDuration || durationProp || 0
  const contentWidth = voiceContentWidth(fullDuration, position === 'right')
  // The track's width before it has been measured, so the first decode
  // buckets close to the right count. The transcribe button takes its slot
  // out of the waveform, never out of the bubble's width.
  const expectedTrackWidth = voiceTrackWidth(contentWidth, ROW_PADDING_H, isTranscribeVisible)
  const barCount = barCountForWidth(trackWidth > 0 ? trackWidth : expectedTrackWidth)
  const barCountRef = useRef(barCount)
  // Read when the file has decoded: a new `duration` on the message must not fetch and decode
  // the file again, which also stopped a note that was playing.
  const durationPropRef = useRef(durationProp)
  useLayoutEffect(() => {
    barCountRef.current = barCount
    durationPropRef.current = durationProp
  })
  // The waveform the server sent with the note is drawn first, so
  // the bars are there before the file is; only without one is it decoded from the audio.
  const serverWaveform = message?.waveform
  const serverLevels = useMemo(() => levelsFromWaveform(serverWaveform, barCount), [serverWaveform, barCount])
  const levels = serverLevels.length ? serverLevels : decodedLevels
  // With both the bars and the length on the message there is nothing to show from the samples.
  // Decoding it as its row mounts would only spend time and memory on a note that may never be
  // played, so that waits for the first play. Read once the file is here, like the duration above.
  const canDeferDecodeRef = useRef(false)
  useLayoutEffect(() => {
    canDeferDecodeRef.current = serverLevels.length > 0 && !!durationProp && durationProp > 0
  })

  useEffect(() => {
    if (!shouldLoad)
      return

    let cancelled = false
    let abortDownload: (() => void) | null = null

    ;(async () => {
      let source: string | ArrayBuffer = uri
      if (isRemote) {
        downloadProgress.set(0)
        setIsFetching(true)
        const download = downloadWithProgress(uri, fraction => {
          downloadProgress.set(fraction)
        })
        abortDownload = download.abort
        try {
          source = await download.promise
        } catch {
          abortDownload = null
          // A failed fetch goes back to the download arrow, for a retry by tap.
          if (!cancelled) {
            setIsFetching(false)
            setUnfetchedUri(uri)
          }
          return
        }
        abortDownload = null
        if (cancelled)
          return

        // On disk, the button turns to play at once; decoding the waveform
        // follows, and a tap meanwhile plays once it is ready.
        setIsFetching(false)
      }

      const decode = async () => {
        try {
          const buffer = await decodeAudio(source)
          if (cancelled)
            return

          bufferRef.current = buffer
          durationRef.current = bufferDuration(buffer, durationPropRef.current)
          setDecodedDuration(durationRef.current)
          setLevels(levelsFromSamples(buffer.getChannelData(0), barCountRef.current))
          setIsFetching(false)
          const pendingPlay = pendingPlayRef.current
          if (pendingPlay != null) {
            pendingPlayRef.current = null
            playFromRef.current(pendingPlay)
          }
        } catch {
          if (!cancelled) {
            setUndecodableUri(uri)
            setIsFetching(false)
            // The tap is over: a working file that comes later does not start by itself.
            pendingPlayRef.current = null
            releasePlayback(playerId)
          }
        }
      }

      if (!canDeferDecodeRef.current || pendingPlayRef.current != null) {
        await decode()
        return
      }

      // The samples of the file this one replaces, if any.
      bufferRef.current = null
      startDecodeRef.current = () => {
        startDecodeRef.current = null
        void decode()
      }
      setIsDecodeDeferred(true)
    })()

    return () => {
      cancelled = true
      startDecodeRef.current = null
      setIsDecodeDeferred(false)
      abortDownload?.()
      // A note playing the file that is going away (a new uri, an app download starting) stops
      // and shows as stopped.
      dropSource()
      stopRaf()
      releasePlayback(playerId)
      stopRunningSource()
    }
  }, [uri, isRemote, shouldLoad, downloadProgress, stopRaf, playerId, bufferRef, durationRef, pendingPlayRef, startDecodeRef, playFromRef, dropSource, stopRunningSource])

  // Re-bucket an already-decoded waveform when the bar count changes.
  useEffect(() => {
    const buffer = bufferRef.current
    if (!buffer || barCount <= 0)
      return

    setLevels(levelsFromSamples(buffer.getChannelData(0), barCount))
  }, [barCount, bufferRef])

  const retry = useCallback(() => {
    setIsCancelled(false)
    setUnfetchedUri(null)
  }, [])

  return {
    levels,
    failed,
    markFailed,
    retry,
    transfer,
    isDownloadRequired,
    shouldLoad,
    isFetching,
    setIsCancelled,
    setIsRequested,
    downloadProgress,
    fullDuration,
    // Ready to be played: decoded, or here and decoded by the first play.
    isReady: decodedDuration > 0 || isDecodeDeferred,
    contentWidth,
    barCount,
  }
}
