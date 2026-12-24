import { ComponentRef, createContext, useCallback, useContext } from 'react'
import { Platform, View } from 'react-native'
import { SharedValue } from 'react-native-reanimated'

import { FlightList } from './sendFlight'

type HostView = ComponentRef<typeof View>

/** The message list, for a row to give a send flight its landing spot in. */
export interface SendFlightList {
  /** The list's scroll view, or nothing before it mounts. */
  getScroller: () => HostView | null | undefined
  /** The list's scroll offset, on the UI thread. */
  offset: SharedValue<number>
  /** The offset of the list's end, which a message just sent takes the list to. */
  getEnd: () => number | undefined
}

export const SendFlightListContext = createContext<SendFlightList | null>(null)

interface LandingSpot {
  x: number
  y: number
  width: number
  height: number
  list?: FlightList
}

/**
 * Measures a view of a just-sent message as a flight's landing spot: where it rests once the list
 * has reached its end, not where the row was first laid out, below the composer.
 *
 * It is measured against the list's content, which a scroll under way does not touch, and a frame
 * after the row's layout: a conversation shorter than the list has moved up by the row's real
 * height by then. Returns what calls it off.
 */
export function useMeasureLanding () {
  const list = useContext(SendFlightListContext)
  return useCallback((view: HostView, onMeasured: (spot: LandingSpot) => void) => {
    const frame = requestAnimationFrame(() => {
      const measureOnScreen = () =>
        view.measureInWindow((x, y, width, height) => onMeasured({ x, y, width, height }))
      const scroller = list?.getScroller()
      const end = list?.getEnd()
      if (!list || !scroller || end == null) {
        measureOnScreen()
        return
      }

      scroller.measureInWindow((listX, listY) => {
        view.measureLayout(scroller, (left, top, width, height) => {
          // A browser counts from the top of what is on screen of the list.
          const scrolled = Platform.OS === 'web' ? list.offset.get() : 0
          onMeasured({ x: listX + left, y: listY + top + scrolled - end, width, height, list: { offset: list.offset, end } })
        }, measureOnScreen)
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [list])
}
