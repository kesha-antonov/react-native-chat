import React, { useEffect, useMemo, useState } from 'react'
import { Text } from 'react-native'
import { SharedValue, runOnJS, useAnimatedReaction } from 'react-native-reanimated'

import { useTheme } from '../hooks/useTheme'
import { TranscriptionWord } from '../Models'
import { activeTranscriptionWord, getTranscriptionWords } from '../transcription'

export type TranscriptionClock =
  | number
  | { progress: SharedValue<number>, duration: number }
  | { readTime: () => number }

export function TimedTranscription ({ text, words, clock }: {
  text: string
  words: readonly TranscriptionWord[]
  clock?: TranscriptionClock
}) {
  const theme = useTheme()
  const timings = useMemo(() => getTranscriptionWords(text, words), [text, words])
  const [progressIndex, setProgressIndex] = useState(-1)
  const progress = typeof clock === 'object' && 'progress' in clock ? clock.progress : undefined
  const duration = typeof clock === 'object' && 'duration' in clock ? clock.duration : 0
  const readTime = typeof clock === 'object' && 'readTime' in clock ? clock.readTime : undefined

  useEffect(() => {
    if (!readTime || !timings)
      return
    let previousIndex: number | undefined
    const update = () => {
      const index = activeTranscriptionWord(timings, readTime())
      if (index !== previousIndex) {
        previousIndex = index
        setProgressIndex(index)
      }
    }
    update()
    const interval = setInterval(update, 50)
    return () => clearInterval(interval)
  }, [readTime, timings])

  useAnimatedReaction(
    () => timings && progress && duration > 0
      ? activeTranscriptionWord(timings, progress.get() * duration)
      : -1,
    (index, previous) => {
      if (progress && index !== previous)
        runOnJS(setProgressIndex)(index)
    }
  )

  const index = timings && typeof clock === 'number'
    ? activeTranscriptionWord(timings, clock)
    : progress || readTime ? progressIndex : -1
  const word = timings?.[index]
  if (!word)
    return text

  return (
    <>
      {text.slice(0, word.startOffset)}
      <Text style={{ backgroundColor: theme.colors.selectionBackground }}>
        {text.slice(word.startOffset, word.endOffset)}
      </Text>
      {text.slice(word.endOffset)}
    </>
  )
}
