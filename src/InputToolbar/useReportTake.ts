import { useEffect, useLayoutEffect, useRef } from 'react'

/**
 * Tells the app when a voice or round take starts and ends, its preview included. Read through a
 * ref, so an inline `onRecordingTakeChange` does not report the take as ended and started again
 * on every render. A take that is still on when the composer unmounts is reported as ended.
 */
export function useReportTake (isTakeInProgress: boolean, onRecordingTakeChange?: (inProgress: boolean) => void) {
  const callbackRef = useRef(onRecordingTakeChange)
  useLayoutEffect(() => {
    callbackRef.current = onRecordingTakeChange
  })

  useEffect(() => {
    if (!isTakeInProgress)
      return

    callbackRef.current?.(true)
    return () => callbackRef.current?.(false)
  }, [isTakeInProgress])
}
