import { SharedValue } from 'react-native-reanimated'

import { AnimatedList } from './types'

type ReportInset = AnimatedList['reportContentInset']

/**
 * Has the list take note of the room the lift makes at its end (`planListLift`), and no more.
 *
 * Told of a new inset while it stands at its newest message, the list goes there again by itself, with
 * an animation of its own. `useLiftScroll` takes it there already, in step with the composer, and
 * between the two the rows strayed up to 45 from it. The keyboard-aware list reports an inset without
 * that while the keyboard is up, but knows of no panel in the keyboard's place.
 */
export function keepRoomQuiet (list: AnimatedList, room: SharedValue<number>) {
  const handle = list as AnimatedList & { reportContentInsetForScrollInternal?: ReportInset }
  const report = handle.reportContentInset
  const reportQuietly = handle.reportContentInsetForScrollInternal
  if (!reportQuietly)
    return

  let lastRoom = 0
  const isRoomNew = () => {
    const previous = lastRoom
    lastRoom = room.get()
    return lastRoom !== previous
  }
  handle.reportContentInsetForScrollInternal = inset => {
    isRoomNew()
    reportQuietly(inset)
  }
  handle.reportContentInset = inset => (isRoomNew() ? reportQuietly : report)(inset)
}
