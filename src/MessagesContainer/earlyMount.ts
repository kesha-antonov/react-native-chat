import { createContext } from 'react'
import { Platform } from 'react-native'

/** As much of a host view as the early mount needs. */
export interface EarlyMountView {
  setNativeProps?: (props: object) => void
}

export interface EarlyMount {
  /** The view the first rows are handed over through: any view of the chat that is already there. */
  setView: (view: EarlyMountView | null) => void
  /** A row has been committed. */
  onRowCommit: () => void
  /** The list shows its rows from here on, so nothing may reach the screen half done. */
  stop: () => void
}

// What the view has anyway. The prop is not the point, the commit it makes is.
const NOTHING_NEW = { style: { opacity: 1 } }

/**
 * Hands a chat's first rows to the native side as soon as React has committed them, instead of
 * when the task that built them ends.
 *
 * React Native mounts what React committed once the JavaScript task is over, and the task that
 * builds the first rows goes on for a while after committing them: the list measures them, their
 * effects run, and they are placed again by their measured heights. Creating the rows' views is
 * about as much work again, on another thread, and it waited for all of that. A prop set straight
 * on a view is mounted at once, with everything committed before it, so one is set on the chat's
 * own wrapper, to the value it has anyway, and the views are created while the task finishes.
 *
 * Legend List did this by accident up to 3.9.1, by setting its content height the same way; a chat
 * opens a frame later on the versions since, without this.
 *
 * Only while the chat opens, when the list keeps its rows hidden until it has scrolled to where it
 * starts: what is mounted early is the rows at their estimated positions, which a list that shows
 * its rows must never put on screen. So not after the list has loaded, and not for a list told to
 * show its rows at once (`showImmediately`).
 *
 * On iOS only. Android creates a row's views ahead of the mount by itself, so there is less to
 * win there, and nothing has been measured.
 */
export function createEarlyMount (isHiddenWhileOpening: boolean): EarlyMount {
  let view: EarlyMountView | null = null
  let isPending = Platform.OS === 'ios' && isHiddenWhileOpening

  return {
    setView (next) {
      view = next
    },
    onRowCommit () {
      if (!isPending)
        return
      isPending = false
      view?.setNativeProps?.(NOTHING_NEW)
    },
    stop () {
      isPending = false
    },
  }
}

/** `onRowCommit` of the list a row belongs to. */
export const EarlyMountContext = createContext<(() => void) | null>(null)
