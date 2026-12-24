import { PixelRatio, Platform } from 'react-native'
import { SharedValue, useAnimatedReaction, useSharedValue } from 'react-native-reanimated'

import { endAfterShrink, INITIAL_LIFT_SCROLL, planLiftScroll, stirBeforeClosing } from './liftScroll'

const PIXEL = 1 / PixelRatio.get()

interface LiftScrollOptions {
  /** Scrolls the list, on the UI thread (`useScrollInStep`). */
  scroll: (offset: number) => void
  scrollOffset: SharedValue<number>
  contentHeight: SharedValue<number>
  listHeight: SharedValue<number>
  /** How far the list is scrolled up with the composer (`planListLift`). */
  lift: SharedValue<number>
  /** The room at the list's end. */
  room: SharedValue<number>
  /** The keyboard is on its way by itself. */
  isMoving: SharedValue<boolean>
  /** A finger drags the keyboard down, and the list with it. */
  isDragged: SharedValue<boolean>
}

/**
 * Scrolls the list by as much as the chat is lifted, in the frame the composer moves in, so the rows
 * above the composer stay there (`planLiftScroll`).
 */
export function useLiftScroll ({ scroll, scrollOffset, contentHeight, listHeight, lift, room, isMoving, isDragged }: LiftScrollOptions) {
  const state = useSharedValue(INITIAL_LIFT_SCROLL)

  useAnimatedReaction(
    () => lift.value,
    (current, previous) => {
      if (previous == null || current === previous || isDragged.get())
        return
      const plan = planLiftScroll(state.get(), {
        now: Date.now(),
        offset: scrollOffset.get(),
        from: previous,
        to: current,
        contentHeight: contentHeight.get(),
        listHeight: listHeight.get(),
      })
      state.set(plan.state)
      scroll(plan.offset)
    }
  )

  useAnimatedReaction(
    () => isMoving.value,
    (current, previous) => {
      if (Platform.OS !== 'android' || !current || previous == null || isDragged.get())
        return
      const stir = stirBeforeClosing({ now: Date.now(), offset: scrollOffset.get(), lift: lift.get(), pixel: PIXEL })
      if (!stir)
        return
      state.set(stir.state)
      scroll(stir.offset)
    }
  )

  useAnimatedReaction(
    () => contentHeight.value,
    (current, previous) => {
      if (Platform.OS !== 'android' || previous == null)
        return
      const end = endAfterShrink({
        before: previous,
        after: current,
        offset: scrollOffset.get(),
        listHeight: listHeight.get(),
        room: room.get(),
      })
      if (end != null)
        scroll(end)
    }
  )
}
