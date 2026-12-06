import { sanitizeMessage } from '../sanitizeMessage'
import { activeTranscriptionWord, getTranscriptionWords } from '../transcription'

const TEXT = 'Hello, world!'
const WORDS = [
  { startTime: 0, endTime: 0.4, startOffset: 0, endOffset: 5 },
  { startTime: 0.6, endTime: 1, startOffset: 7, endOffset: 12 },
]

describe('timed transcription words', () => {
  it('accepts ordered ranges that fit the text', () => {
    expect(getTranscriptionWords(TEXT, WORDS)).toBe(WORDS)
  })

  it('rejects ranges out of order, overlapping, empty or past the text', () => {
    expect(getTranscriptionWords(undefined, WORDS)).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [])).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [WORDS[1], WORDS[0]])).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [WORDS[0], { ...WORDS[1], startOffset: 3 }])).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [{ ...WORDS[0], endTime: 0 }])).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [{ ...WORDS[0], endOffset: 99 }])).toBeUndefined()
    expect(getTranscriptionWords(TEXT, [{ ...WORDS[0], startOffset: 0.5 }])).toBeUndefined()
  })

  it('finds the word spoken at a time, and none in the gaps', () => {
    expect(activeTranscriptionWord(WORDS, 0)).toBe(0)
    expect(activeTranscriptionWord(WORDS, 0.39)).toBe(0)
    expect(activeTranscriptionWord(WORDS, 0.5)).toBe(-1)
    expect(activeTranscriptionWord(WORDS, 0.6)).toBe(1)
    expect(activeTranscriptionWord(WORDS, 1)).toBe(-1)
    expect(activeTranscriptionWord(WORDS, NaN)).toBe(-1)
  })

  it('drops invalid words from a message and keeps valid ones', () => {
    const base = { _id: 1, text: '', createdAt: 0, user: { _id: 1 }, audio: 'file:///a.m4a', transcription: TEXT }
    expect(sanitizeMessage({ ...base, transcriptionWords: WORDS }).transcriptionWords).toBe(WORDS)
    expect(sanitizeMessage({ ...base, transcriptionWords: [WORDS[1], WORDS[0]] }).transcriptionWords).toBeUndefined()
  })
})
