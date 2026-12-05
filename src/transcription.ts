import type { TranscriptionWord } from './Models'

export function getTranscriptionWords (text: string | undefined, value: unknown): readonly TranscriptionWord[] | undefined {
  if (!text || !Array.isArray(value) || value.length === 0)
    return undefined

  let endTime = 0
  let endOffset = 0
  for (const word of value) {
    if (!word || !Number.isFinite(word.startTime) || !Number.isFinite(word.endTime) ||
      !Number.isInteger(word.startOffset) || !Number.isInteger(word.endOffset) ||
      word.startTime < endTime || word.endTime <= word.startTime ||
      word.startOffset < endOffset || word.endOffset <= word.startOffset || word.endOffset > text.length)
      return undefined

    endTime = word.endTime
    endOffset = word.endOffset
  }
  return value
}

export function activeTranscriptionWord (words: readonly TranscriptionWord[], time: number): number {
  'worklet'

  if (!Number.isFinite(time))
    return -1
  let lo = 0
  let hi = words.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (words[mid].startTime <= time)
      lo = mid + 1
    else
      hi = mid
  }
  const index = lo - 1
  return index >= 0 && time < words[index].endTime ? index : -1
}
