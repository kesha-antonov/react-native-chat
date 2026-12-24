import React, { useCallback } from 'react'
import { LayoutChangeEvent, Platform, StyleSheet, View } from 'react-native'
import Animated, {
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'

import { KeyboardLiftClip, useKeyboardLiftContext } from '../components/keyboardLift'
import {
  framePlace,
  holdShift,
  isFrameBusy,
  MIN_CHANGE,
  planFrameHeight,
  planHold,
  planOpeningChange,
  shouldKeepTallFrame,
} from './listFrameHold'
import { FrameGeometry } from './useFrameGeometry'
import { ListLifting } from './useListLift'

/** How long a held frame waits for the list's layout before it scrolls anyway. */
const LAYOUT_TIMEOUT_MS = 500
/** The list is still once its offset has not changed for this long. */
const SCROLL_IDLE_MS = 100
/** How many times a held frame's scroll is sent before the hold lets go without it. */
const MAX_SENDS = 3

interface ListFrameProps {
  /** The frame's place, which this keeps. */
  geometry: FrameGeometry
  /** Scrolls the list, on the UI thread (`useScrollInStep`). */
  scroll: (offset: number) => void
  /** The list's scroll offset on the UI thread. */
  scrollOffset: SharedValue<number>
  /** The list's own height, from its `onLayout`, and its content's. */
  listHeight: SharedValue<number>
  contentHeight: SharedValue<number>
  /** How the list goes up with the composer. */
  listLift: ListLifting
  /** The height the rows need, scrolled up with it (`neededHeight`). */
  needed: SharedValue<number>
  /** The list has no rows, or they start at its top instead of ending at its bottom. */
  isEmpty: boolean
  isTopAligned: boolean
  /** Raised before each scroll this makes, so the scroll-to-bottom button does not count it. */
  isScrollAdjusting: SharedValue<boolean>
  children: React.ReactNode
}

/**
 * Keeps the rows at the list's bottom edge in place when the space for the list changes: a
 * header above the chat collapsing with the keyboard (#37), a reply bar opening over the
 * composer, the composer growing a line. An inverted list did this by itself; this one scrolls
 * from the top, so a resize moved every row until a scroll put them back a frame or more later,
 * and while the keyboard moved the list that scroll was lost.
 *
 * The list sits in a frame pinned to the bottom of the space it has, with a height of its own.
 * When the space changes, layout moves nothing at the bottom edge: a taller frame is cut off at
 * the top, and a shorter one shows the rows above it, which the list draws past its own top
 * (`overflow: 'visible'`). Nothing scrolls, so nothing can be lost. A frame that would get shorter
 * keeps its height, its top clipped under whatever grew above the chat (`shouldKeepTallFrame`), and
 * shrinks only when the list is scrolled to its very top. Not one that was seen while the chat was
 * opening, though: a navigation header laid out a moment after it would leave the frame a header too
 * tall for good (`planOpeningChange`). A conversation shorter than the list
 * keeps its frame both ways, until it outgrows it (`planFrameHeight`). With no rows, or few of them
 * at the list's top, there is nothing to hold at the bottom: the frame just fills its space.
 *
 * A list that goes up with the composer as a whole (`planListLift`) is one whose space gets shorter from
 * below: the frame is moved up, and what goes out of sight at its top is dealt with in the same way.
 * What it is raised by beyond the composer goes into its offset together with the frame's height.
 *
 * The frame's height follows once the keyboard and the list are still - the keyboard, a fling
 * and the list's animated scroll to the newest message all run over a scroll made meanwhile. On iOS
 * the scroll that keeps the rows where they are comes in one piece with it. Android scrolls no
 * further than the list is laid out for: there the height changes together with a move of the frame
 * that undoes it, and the scroll that replaces the move comes after. The move gives way as the
 * list's offset changes, so the rows stay put whichever frame the scroll lands in, and whoever makes it.
 */
export function ListFrame ({
  geometry,
  scroll,
  scrollOffset,
  listHeight,
  contentHeight,
  listLift,
  needed,
  isEmpty,
  isTopAligned,
  isScrollAdjusting,
  children,
}: ListFrameProps) {
  const keyboardLift = useKeyboardLiftContext()
  const none = useSharedValue(0)
  const still = useSharedValue(false)
  const chatLift = keyboardLift?.lift ?? none
  const chatLiftTarget = keyboardLift?.target ?? none
  const isKeyboardMoving = keyboardLift?.isMoving ?? still
  const isKeyboardDragged = keyboardLift?.isDragged ?? still
  const { extra, lift, settle } = listLift

  // A frame that changed height is moved by `shift` until the list has scrolled by as much: the
  // rows stay where they are. `held` is how far the scroll has to go, down (+) or up (-), and
  // `heldUntil` the offset it ends at.
  const { available, raise, frameHeight, shift } = geometry
  const held = useSharedValue(0)
  const heldUntil = useSharedValue(0)
  // A shorter frame kept tall (`shouldKeepTallFrame`) until the list is scrolled to its top.
  const isKeptTall = useSharedValue(false)
  // When the frame got its first height, the space the frame last set out to take, and when that
  // was if the chat was opening (`planOpeningChange`), 0 otherwise.
  const openedAt = useSharedValue(0)
  const wantedSpace = useSharedValue(0)
  const openingChangeAt = useSharedValue(0)
  const isScrollSent = useSharedValue(false)
  const sends = useSharedValue(0)
  const heldAt = useSharedValue(0)
  // The offset that goes with a change of the frame on iOS, below 0 when none does.
  const offsetWithFrame = useSharedValue(-1)
  const scrollChangedAt = useSharedValue(0)
  const liftChangedAt = useSharedValue(0)
  const neededChangedAt = useSharedValue(0)
  const isWaiting = useSharedValue(false)
  // Bumped to look again a frame later.
  const tick = useSharedValue(0)

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    available.set(event.nativeEvent.layout.height)
  }, [available])

  /** What is left of the space above the composer, for a list that goes up as a whole. */
  const inSight = () => {
    'worklet'
    return available.get() - raise.get() + extra.get()
  }

  /** The keyboard, or a panel in its place, is on its way and scrolls the list. */
  const isLiftUnderWay = () => {
    'worklet'
    return isKeyboardMoving.get() || isKeyboardDragged.get() || Math.abs(chatLiftTarget.get() - chatLift.get()) >= MIN_CHANGE
  }

  useAnimatedReaction(
    () => chatLift.value,
    (current, previous) => {
      if (previous != null && current !== previous)
        liftChangedAt.set(Date.now())
    }
  )
  useAnimatedReaction(
    () => needed.value,
    (current, previous) => {
      if (previous == null || current === previous)
        return
      neededChangedAt.set(Date.now())
      // The rows may have outgrown a frame that was left as it was, or one filling its space.
      if (!isKeptTall.get() && (frameHeight.get() === 0 || Math.abs(inSight() - frameHeight.get()) >= MIN_CHANGE))
        tick.set(tick.get() + 1)
    }
  )
  useAnimatedReaction(
    () => scrollOffset.value,
    (current, previous) => {
      if (previous == null || current === previous)
        return
      scrollChangedAt.set(Date.now())
      // The list may have reached its top: look again once it is still.
      if (isKeptTall.get())
        tick.set(tick.get() + 1)
      const hold = held.get()
      if (hold === 0)
        return
      const next = holdShift(hold, heldUntil.get(), current)
      if (next === 0)
        held.set(0)
      shift.set(next)
    }
  )
  // With its rows held where they are, the list is raised by as much all the way while the composer goes
  // down: only `extra` tells of that.
  useAnimatedReaction(
    () => `${available.value}:${raise.value}:${extra.value}:${listHeight.value}:${isKeyboardMoving.value}:${tick.value}`,
    () => {
      const space = available.get()
      if (space <= 0)
        return
      const now = Date.now()
      const isOpening = openedAt.get() === 0
      if (isOpening)
        openedAt.set(now)
      const hold = held.get()
      const isFilling = isEmpty || (isTopAligned && needed.get() <= space)
      if (hold === 0 && (isFilling || frameHeight.get() === 0)) {
        // The first message of an empty chat finds the frame as tall as that was drawn.
        frameHeight.set(isFilling ? 0 : isOpening ? space : space - raise.get())
        return
      }
      const left = inSight()
      const isSettled = extra.get() === 0
      if (hold === 0 && isSettled && Math.abs(left - frameHeight.get()) < MIN_CHANGE) {
        wantedSpace.set(0)
        isKeptTall.set(false)
        return
      }
      const lookAgain = () => {
        if (isWaiting.get())
          return
        isWaiting.set(true)
        requestAnimationFrame(() => {
          isWaiting.set(false)
          tick.set(tick.get() + 1)
        })
      }
      if (hold !== 0) {
        // A shorter frame's scroll has nowhere to go until the list is laid out at the new
        // height: before that it stops at the old end.
        const isListLaidOut = Math.abs(listHeight.get() - frameHeight.get()) < MIN_CHANGE ||
          now - heldAt.get() >= LAYOUT_TIMEOUT_MS
        // The list's own animated scroll to the newest message runs over a scroll made here, and
        // the hold follows it meanwhile; this one goes out again once the list is still.
        const isListStill = now - scrollChangedAt.get() >= SCROLL_IDLE_MS && now - heldAt.get() >= SCROLL_IDLE_MS
        const isSent = isScrollSent.get()
        if (isSent ? !isListStill : !isListLaidOut)
          return lookAgain()
        // Sent, the list still, and not there: the offset is out of reach.
        if (isSent && sends.get() >= MAX_SENDS) {
          held.set(0)
          shift.set(0)
          return
        }
        isScrollSent.set(true)
        sends.set(sends.get() + 1)
        heldAt.set(now)
        isScrollAdjusting.set(true)
        // It lands a frame later, when its own event lets go of the hold.
        scroll(heldUntil.get())
        return lookAgain()
      }
      const change = {
        space: left,
        frameHeight: frameHeight.get(),
        scroll: scrollOffset.get(),
        contentHeight: contentHeight.get(),
        lift: lift.get(),
        isAndroid: Platform.OS === 'android',
      }
      // Decided once, when the new space is first seen: where the list is by the time it is still
      // is the user's doing.
      if (wantedSpace.get() !== space) {
        wantedSpace.set(space)
        const opening = planOpeningChange({ ...change, space, sinceOpened: now - openedAt.get() })
        openingChangeAt.set(opening === 'usual' ? 0 : now)
        if (opening === 'follow') {
          frameHeight.set(space)
          return
        }
      }
      // Taken: from here on the frame changes as in any open chat, also under a keyboard that was up already.
      if (Math.abs(space - change.frameHeight) < MIN_CHANGE)
        openingChangeAt.set(0)
      const isOpeningChange = openingChangeAt.get() !== 0
      const height = isOpeningChange
        ? space
        : planFrameHeight({ space: left, frameHeight: change.frameHeight, needed: needed.get() })
      if (isSettled && Math.abs(height - change.frameHeight) < MIN_CHANGE) {
        isKeptTall.set(false)
        return
      }
      const isBusy = isFrameBusy({
        now,
        isLiftUnderWay: isLiftUnderWay(),
        liftChangedAt: liftChangedAt.get(),
        scrollChangedAt: scrollChangedAt.get(),
        neededChangedAt: neededChangedAt.get(),
        openingChangeAt: openingChangeAt.get(),
        isForRows: !isOpeningChange && height !== left,
      })
      if (isBusy)
        return lookAgain()
      isKeptTall.set(!isOpeningChange && shouldKeepTallFrame({
        ...change,
        space: height,
        scroll: change.scroll + extra.get(),
      }))
      if ((isKeptTall.get() && isSettled) || isWaiting.get())
        return
      const nextHeight = isKeptTall.get() ? change.frameHeight : height
      // The frame's height, what the list is raised by and its offset are one change. Made here, while
      // the mappers run, the frame's style would take the height a frame before the rest.
      isWaiting.set(true)
      requestAnimationFrame(() => {
        isWaiting.set(false)
        lookAgain()
        // Of two scrolls in one frame the list makes only the last.
        if (isLiftUnderWay())
          return
        const { until, distance } = planHold({
          ...change,
          space: nextHeight,
          scroll: scrollOffset.get(),
          extra: extra.get(),
        })
        settle()
        frameHeight.set(nextHeight)
        if (distance === 0)
          return
        if (Platform.OS === 'ios') {
          offsetWithFrame.set(until)
          return
        }
        // The frame's top edge moved and the rows with it: the frame is moved back by as much, in
        // the same frame, and the scroll that replaces the move follows.
        held.set(distance)
        heldUntil.set(until)
        shift.set(-distance)
        isScrollSent.set(false)
        sends.set(0)
        heldAt.set(Date.now())
      })
    }
  )

  // In one run of the mappers with the frame's style, which makes the two one change.
  useAnimatedReaction(
    () => offsetWithFrame.value,
    offset => {
      if (offset < 0)
        return
      offsetWithFrame.set(-1)
      isScrollAdjusting.set(true)
      scroll(offset)
    }
  )
  const isFromTop = isEmpty || isTopAligned
  const frameStyle = useAnimatedStyle(() => framePlace({
    frameHeight: frameHeight.value,
    available: available.value,
    up: raise.value - shift.value,
    isFromTop,
  }))

  // The web lays a resize out in the frame it scrolls in: the list just ends where the composer,
  // lifted by an in-app panel, begins (`useKeepBottomEdge` keeps its bottom rows there).
  const webStyle = useAnimatedStyle(() => ({ marginBottom: chatLift.value }))
  if (Platform.OS === 'web')
    return <Animated.View style={[styles.webFrame, webStyle]}>{children}</Animated.View>

  return (
    <View style={styles.space} onLayout={onLayout}>
      <KeyboardLiftClip>
        <Animated.View style={[styles.frame, frameStyle]} collapsable={false}>
          {children}
        </Animated.View>
      </KeyboardLiftClip>
    </View>
  )
}

const styles = StyleSheet.create({
  space: {
    flex: 1,
    overflow: 'hidden',
  },
  webFrame: {
    flex: 1,
  },
  frame: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
})
