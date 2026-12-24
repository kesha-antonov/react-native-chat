import { useCallback, useState } from 'react'
import { Keyboard, LayoutChangeEvent } from 'react-native'

import { useComposerPanels } from '../composerPanels'
import { MAX_ROUND_SIZE, MIN_ROUND_SIZE, RING_GAP, RING_STROKE, ROUND_MARGIN } from './constants'

/** Lays out the circle as large as the space above the composer allows. */
export function useRoundLayout () {
  const composerPanels = useComposerPanels()
  const [area, setArea] = useState({ width: 0, height: 0 })
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout
    setArea({ width, height })
    // A take leaves the keyboard open, but in landscape it takes nearly all of the height.
    if (height - ROUND_MARGIN < MIN_ROUND_SIZE) {
      Keyboard.dismiss()
      composerPanels?.close()
    }
  }, [composerPanels])

  // The preview fills most of the chat.
  const roundSize = Math.max(0, Math.min(area.width * 0.82, area.height - ROUND_MARGIN, MAX_ROUND_SIZE))
  const ringRadius = roundSize / 2 + RING_GAP
  return {
    area,
    onLayout,
    roundSize,
    ringRadius,
    ringCircumference: 2 * Math.PI * ringRadius,
    ringBox: (ringRadius + RING_STROKE) * 2,
  }
}
