import React, { useCallback } from 'react'
import { LayoutChangeEvent, Platform, StyleSheet, View } from 'react-native'
import Animated, {
  AnimatedRef,
  scrollTo,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'

import { KeyboardLiftClip, useKeyboardLiftContext } from '../components/keyboardLift'
import { holdShift, MIN_CHANGE, planHold, shouldKeepTallFrame } from './listFrameHold'

/** The keyboard lift and the scroll have settled once they have not changed for this long. */
const SETTLE_MS = 250
/** How long a held frame waits for the list's layout before it scrolls anyway. */
const LAYOUT_TIMEOUT_MS = 500
/** The list is still once its offset has not changed for this long. */
const SCROLL_IDLE_MS = 100
/** How many times a held frame's scroll is sent before the hold lets go without it. */
const MAX_SENDS = 3

interface ListFrameProps {
  /** The list's scroll view, scrolled on the UI thread. */
  scrollRef: AnimatedRef<Animated.ScrollView>
  /** The list's scroll offset on the UI thread. */
  scrollOffset: SharedValue<number>
  /** The list's own height, from its `onLayout`, and its content's. */
  listHeight: SharedValue<number>
  contentHeight: SharedValue<number>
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
 * shrinks only when the list is scrolled to its very top.
 *
 * The frame's height follows once the keyboard and the list are still - the keyboard, a fling
 * and the list's animated scroll to the newest message all run over a scroll made meanwhile. It
 * changes together with a move of the frame that undoes it, and the scroll that replaces the
 * move comes after; the move gives way as the list's offset changes, so the rows stay put
 * whichever frame the scroll lands in, and whoever makes it.
 */
export function ListFrame ({ scrollRef, scrollOffset, listHeight, contentHeight, isScrollAdjusting, children }: ListFrameProps) {
  const keyboardLift = useKeyboardLiftContext()
  const none = useSharedValue(0)
  const still = useSharedValue(false)
  const lift = keyboardLift?.lift ?? none
  const isKeyboardMoving = keyboardLift?.isMoving ?? still

  // The space the list has, and the height its frame is at; 0 until the first layout.
  const available = useSharedValue(0)
  const frameHeight = useSharedValue(0)
  // A frame that changed height is moved by `shift` until the list has scrolled by as much: the
  // rows stay where they are. `held` is how far the scroll has to go, down (+) or up (-), and
  // `heldUntil` the offset it ends at.
  const held = useSharedValue(0)
  const heldUntil = useSharedValue(0)
  const shift = useSharedValue(0)
  // A shorter frame kept tall (`shouldKeepTallFrame`) until the list is scrolled to its top.
  const isKeptTall = useSharedValue(false)
  const isScrollSent = useSharedValue(false)
  const sends = useSharedValue(0)
  const heldAt = useSharedValue(0)
  const scrollChangedAt = useSharedValue(0)
  const liftChangedAt = useSharedValue(0)
  const isWaiting = useSharedValue(false)
  // Bumped to look again a frame later.
  const tick = useSharedValue(0)

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    available.set(event.nativeEvent.layout.height)
  }, [available])

  useAnimatedReaction(
    () => lift.value,
    (current, previous) => {
      if (previous != null && current !== previous)
        liftChangedAt.set(Date.now())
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
  useAnimatedReaction(
    () => `${available.value}:${listHeight.value}:${isKeyboardMoving.value}:${tick.value}`,
    () => {
      const space = available.get()
      if (space <= 0)
        return
      if (frameHeight.get() === 0) {
        frameHeight.set(space)
        return
      }
      const hold = held.get()
      const growth = hold !== 0 ? 0 : space - frameHeight.get()
      if (hold === 0 && Math.abs(growth) < MIN_CHANGE)
        return
      const now = Date.now()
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
        scrollTo(scrollRef, 0, heldUntil.get(), false)
        // iOS scrolls there and then; Android a frame later, when the scroll's own event lets
        // go of the hold in the frame it lands in.
        if (Platform.OS === 'ios') {
          held.set(0)
          shift.set(0)
          return
        }
        return lookAgain()
      }
      // The keyboard and the panels in its place scroll the list to offsets of their own, and a
      // fling or the list's animated scroll to the newest message runs over a scroll made here.
      const isBusy = isKeyboardMoving.get() ||
        now - liftChangedAt.get() < SETTLE_MS ||
        now - scrollChangedAt.get() < SETTLE_MS
      if (isBusy)
        return lookAgain()
      const change = {
        space,
        frameHeight: frameHeight.get(),
        scroll: scrollOffset.get(),
        contentHeight: contentHeight.get(),
        lift: lift.get(),
      }
      isKeptTall.set(shouldKeepTallFrame(change))
      if (isKeptTall.get())
        return
      const { until, distance } = planHold({
        space,
        frameHeight: frameHeight.get(),
        scroll: scrollOffset.get(),
        contentHeight: contentHeight.get(),
        lift: lift.get(),
        isAndroid: Platform.OS === 'android',
      })
      frameHeight.set(space)
      if (distance === 0)
        return
      // The frame's top edge moved and the rows with it: the frame is moved back by as much, in
      // the same frame, and the scroll that replaces the move follows.
      held.set(distance)
      heldUntil.set(until)
      shift.set(-distance)
      isScrollSent.set(false)
      sends.set(0)
      heldAt.set(now)
      lookAgain()
    }
  )

  const frameStyle = useAnimatedStyle(() => ({
    height: frameHeight.value === 0 ? '100%' : frameHeight.value,
    transform: [{ translateY: shift.value }],
  }))

  // The web lays a resize out in the frame it scrolls in: the list just ends where the composer,
  // lifted by an in-app panel, begins (`useKeepBottomEdge` keeps its bottom rows there).
  const webStyle = useAnimatedStyle(() => ({ marginBottom: lift.value }))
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
