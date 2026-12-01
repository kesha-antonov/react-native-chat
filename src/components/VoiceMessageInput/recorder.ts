import { Platform } from 'react-native'

import { IMessage } from '../../Models'
import { getExpoAudio, hasVoiceRecording } from '../../optional'
import { levelsFromSamples } from '../voiceWaveform'
import { METERING_FLOOR_DB } from './constants'

// Optional recorder. Resolved through the optional-peer registry (`src/optional`) so the bundle works
// whether or not the consumer installed `expo-audio` (Metro treats
// try/catch-wrapped requires as optional dependencies).
export const expoAudio = getExpoAudio()

/** @deprecated Use `getChatCapabilities().voiceRecording`. */
export const isVoiceRecordingAvailable = hasVoiceRecording()

/** Map an expo-audio metering value (dB) onto a 0..1 bar height. */
export const normalizeMetering = (db: number | undefined) => {
  if (db == null || !Number.isFinite(db))
    return 0

  const clamped = Math.max(METERING_FLOOR_DB, Math.min(0, db))
  return (clamped - METERING_FLOOR_DB) / -METERING_FLOOR_DB
}

const WAVEFORM_MAX_LEVELS = 100

/**
 * What a voice take adds to the message it is sent as: the file, its length in whole seconds,
 * the levels the microphone metered as `waveform` (at most 100, so the bubble draws the same
 * bars as the take's preview without decoding the file), and `isViewOnce` for a view-once take.
 */
export const voiceMessageFields = (audio: string, durationMs: number, levels: number[], isViewOnce: boolean): Partial<IMessage> => ({
  audio,
  duration: Math.round(durationMs / 1000),
  ...(levels.length ? { waveform: levelsFromSamples(levels, Math.min(levels.length, WAVEFORM_MAX_LEVELS)) } : null),
  ...(isViewOnce ? { isViewOnce: true } : null),
})

// The three best-effort native calls below live at module level because the compiler cannot
// lower an optional chain inside a `try`, and so would skip the whole component.
export const releaseRecorder = (recorder: any) => {
  try {
    recorder?.release?.()
  } catch {
    // already released
  }
}

// The audio session is shared by every recorder in the app, so it is counted: it goes into
// recording mode for the first take and back when the last one is done. The mode changes run
// one after another, since a later one must not overtake an earlier one still in flight.
let audioSessionUsers = 0
let audioSessionWork = Promise.resolve()

const setRecordingMode = (allowsRecording: boolean) => {
  const work = audioSessionWork.then(async () => {
    await expoAudio.setAudioModeAsync?.({ allowsRecording, playsInSilentMode: true })
  })
  audioSessionWork = work.catch(() => {})
  return work
}

export const acquireAudioSession = () => {
  audioSessionUsers++
  return setRecordingMode(true)
}

// Leaves the audio session as we found it. Recording puts iOS into
// PlayAndRecord, which routes playback to the quiet receiver; not restoring it
// makes every voice note played afterwards sound muffled. Best-effort: the
// session is not worth failing a send over. `canRelease` is the app's veto.
export const releaseAudioSession = async (canRelease?: () => boolean) => {
  audioSessionUsers--
  if (audioSessionUsers === 0)
    await Promise.resolve().then(async () => {
      if (audioSessionUsers === 0 && canRelease?.() !== false)
        await setRecordingMode(false)
    }).catch(() => {})
}

export const stopRecorderQuietly = async (recorder: any) => {
  await Promise.resolve().then(() => recorder.stop()).catch(() => {})
}

/**
 * expo-audio's recording options for this platform, as `useAudioRecorder` builds them before
 * creating its recorder (`createRecordingOptions`, which the package does not export).
 */
export const platformRecordingOptions = (options: any) => {
  const common = {
    extension: options.extension,
    sampleRate: options.sampleRate,
    numberOfChannels: options.numberOfChannels,
    bitRate: options.bitRate,
    isMeteringEnabled: options.isMeteringEnabled ?? false,
  }
  if (Platform.OS === 'ios' || Platform.OS === 'android')
    return { ...common, directory: options.directory, fileName: options.fileName, ...options[Platform.OS] }
  return { ...common, ...options.web }
}
