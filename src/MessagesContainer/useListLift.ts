import { useCallback, useMemo } from 'react'
import { SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated'

import { KeyboardLift } from '../components/keyboardLift'
import { LIST_AT_REST, planListLift, settleListLift } from './listLift'

/** How the list goes up with the composer (`planListLift`). */
export interface ListLifting {
  /** How far it is raised as a whole, and how much of that is more than the composer is. */
  raise: SharedValue<number>
  extra: SharedValue<number>
  /** How far it is scrolled up, and the room it has at its end for that. */
  lift: SharedValue<number>
  room: SharedValue<number>
  /** Lets go of `extra`, for the list's offset to make up for it. */
  settle: () => void
}

interface ListLiftOptions {
  /** What lifts the chat; `null` for a list that nothing does. */
  keyboardLift: KeyboardLift | null
  /** The height the rows take (`neededHeight`), and the height there is for them. */
  needed: SharedValue<number>
  available: SharedValue<number>
  /** The height of the list's frame (`ListFrame`), 0 while it fills the space. */
  frameHeight: SharedValue<number>
  scrollOffset: SharedValue<number>
  isTopAligned: boolean
}

/**
 * How much of the chat's lift the list goes up by as a whole (`raise`, for `ListFrame`), and how much of
 * it is scrolled (`lift`, for `useLiftScroll`) in the room it has for that at its end (`room`).
 */
export function useListLift ({
  keyboardLift,
  needed,
  available,
  frameHeight,
  scrollOffset,
  isTopAligned,
}: ListLiftOptions): ListLifting {
  const none = useSharedValue(0)
  const still = useSharedValue(false)
  const chatLift = keyboardLift?.lift ?? none
  const chatRoom = keyboardLift?.room ?? none
  const isDragged = keyboardLift?.isDragged ?? still
  const isMoving = keyboardLift?.isMoving ?? still

  const last = useSharedValue(LIST_AT_REST)
  const plan = useDerivedValue(() => {
    const next = planListLift(last.value, {
      lift: chatLift.value,
      room: chatRoom.value,
      needed: needed.value,
      available: available.value,
      frameHeight: frameHeight.value || available.value,
      offset: scrollOffset.value,
      isTopAligned,
      // Let go of, the keyboard moves by itself again, and the list goes with it.
      isDragged: isDragged.value && !isMoving.value,
    })
    last.set(next)
    return next
  })
  const raise = useDerivedValue(() => plan.value.raise)
  const extra = useDerivedValue(() => plan.value.extra)
  const lift = useDerivedValue(() => plan.value.lift)
  const room = useDerivedValue(() => plan.value.room)
  const settle = useCallback(() => {
    'worklet'

    last.set(settleListLift(last.get()))
  }, [last])

  return useMemo(() => ({ raise, extra, lift, room, settle }), [raise, extra, lift, room, settle])
}
