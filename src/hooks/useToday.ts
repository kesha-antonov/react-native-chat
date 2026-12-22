import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

import { localDayKey } from '../utils'

const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | undefined
let appStateSubscription: { remove: () => void } | undefined

const getToday = () => localDayKey(Date.now())

function scheduleMidnight () {
  clearTimeout(timer)
  const now = new Date()
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()
  timer = setTimeout(update, midnight - now.getTime())
}

function update () {
  scheduleMidnight()
  listeners.forEach(listener => listener())
}

function subscribe (listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    scheduleMidnight()
    // A suspended app's timers do not run: the day may have changed by the time it is back.
    appStateSubscription = AppState.addEventListener('change', state => {
      if (state === 'active')
        update()
    })
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearTimeout(timer)
      appStateSubscription?.remove()
      appStateSubscription = undefined
    }
  }
}

/**
 * The local calendar day it is now, as `localDayKey` gives it. Re-renders at midnight, so
 * "Today" does not stay on yesterday's messages; one timer serves every label on screen.
 */
export const useToday = () => useSyncExternalStore(subscribe, getToday, getToday)
