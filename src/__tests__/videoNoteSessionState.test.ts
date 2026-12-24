import { ringProgressOf } from '../components/VideoNoteCapture/sessionState'
import { ClosingTake } from '../components/VideoNoteCapture/types'
import { createStore } from '../store'

const MAX_MS = 60000

describe('the ring around a round take', () => {
  const closed = (fromPhase: ClosingTake['fromPhase']): ClosingTake =>
    ({ kind: 'capture', isSlideOut: true, uri: null, isFlight: true, fromPhase, elapsed: 15000 })

  // Written to a file, a take of a few seconds had the ring jump to the full circle.
  it.each(['stopping', 'finishing'] as const)('holds its share while the file is written (%s)', phase => {
    const elapsed = createStore(15000)
    expect(ringProgressOf(phase, null, elapsed, MAX_MS)).toEqual({ elapsed, maxMs: MAX_MS })
  })

  it.each(['recording', 'paused', 'stopping', 'finishing'] as const)('holds its share as the circle closes (%s)', phase => {
    expect(ringProgressOf('idle', closed(phase), createStore(0), MAX_MS)).toBe(0.25)
  })

  it('is empty while the camera opens', () => {
    expect(ringProgressOf('preparing', null, createStore(0), MAX_MS)).toBe(0)
  })
})
