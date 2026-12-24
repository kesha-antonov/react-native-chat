import React, { createContext, useContext, useState } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { NativeEvent, useKeyboardHandler, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, {
  AnimatedRef,
  Easing,
  measure,
  SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'

import { furtherOn, isHeldBack, panelLift, roomForLift } from './liftPlan'

/** iOS: a keyboard that sets out, with how things were before it. */
interface Departure {
  event: NativeEvent
  /** Whether it has been decided how the chat goes along. */
  isDecided: boolean
  height: number
  open: number
  lift: number
  /** Where the composer and the probe were on the screen. */
  top?: number
  probed?: number
}

/** A view nobody sees (`KeyboardLiftProbe`), moved to find out whether changes get to the screen. */
interface Probe {
  ref: AnimatedRef<Animated.View>
  place: SharedValue<number>
}

/** How the panel opens and closes when nothing else sets the pace: as Android's keyboard does. */
export const PANEL_SWITCH = { duration: 250, easing: Easing.bezier(0.1992, 0.0106, 0.2792, 0.9103) }

/** An in-app panel in the keyboard's place (the emoji keyboard): what its lift is made of. */
export interface LiftingPanel {
  /** 0 closed, 1 open. */
  open: SharedValue<number>
  /** Where `open` is on its way to. */
  goal: SharedValue<number>
  /** How far the open panel lifts the composer. */
  height: SharedValue<number>
  /** Above 0 while the panel's search has the system keyboard. */
  searching: SharedValue<number>
}

/**
 * How the keyboard lifts the chat (#36). Nothing is laid out again as the keyboard moves: the
 * composer, and whatever sits on the list's bottom edge, ride up on a transform, and the list is
 * scrolled by as much (`useLiftScroll`), so the rows above the composer stay there in every frame.
 *
 * `offset` is how much of the keyboard's height does not reach the chat: the space between the
 * chat's bottom edge and the screen's, plus the home indicator's inset, which the composer keeps
 * as padding and lets the keyboard cover. The keyboard lifts the chat by `max(0, keyboard - offset)`.
 *
 * An in-app panel in the keyboard's place asks for a lift of its own (`panelLift`), and the chat
 * rides on the larger of the two, so trading the keyboard for the panel moves nothing. The list
 * knows only the lift, whichever of them it comes from. The keyboard-aware list can follow the
 * keyboard by itself, but told to leave it to a panel it forgot that it had been scrolled, and the
 * rows stayed up when both had gone.
 *
 * All of it is worked out in one go when the keyboard's event comes in: iOS animates what changes
 * there together with the keyboard, and nothing that changes later. Between a commit of React's and
 * its mount Reanimated holds every change back, though. With messages coming in or an upload under
 * way that is often the case, and the chat was at its place in one jump, with the keyboard sliding in
 * after it. So a view nobody sees is moved first. If that does not get to the screen, the chat goes
 * along with the keyboard frame by frame, as it does on Android. The chat itself cannot be the one to
 * try it with: React's next commit takes along what is held back, and showed it at the end of its way
 * for a frame before it set out.
 */
export interface KeyboardLift {
  offset: number
  /** How far the composer and the list's bottom edge are lifted, and will be. */
  lift: SharedValue<number>
  target: SharedValue<number>
  /** The room the list keeps at its end for what covers it there. */
  room: SharedValue<number>
  /** Written by the panel. */
  panel: LiftingPanel
  /** Whether the keyboard is on its way up or down. */
  isMoving: SharedValue<boolean>
  /** Whether a finger drags the keyboard, and the list with it. */
  isDragged: SharedValue<boolean>
  /** The lifted composer. */
  composerRef: AnimatedRef<Animated.View>
  probe: Probe
}

export const KeyboardLiftContext = createContext<KeyboardLift | null>(null)

export function useKeyboardLiftContext () {
  return useContext(KeyboardLiftContext)
}

export function useLiftingPanel (): LiftingPanel {
  const open = useSharedValue(0)
  const goal = useSharedValue(0)
  const height = useSharedValue(0)
  const searching = useSharedValue(0)
  return { open, goal, height, searching }
}

/** The lift for a chat whose keyboard-free space below it is `offset`. */
export function useKeyboardLift (offset: number): KeyboardLift {
  const isIOS = Platform.OS === 'ios'
  const keyboard = useReanimatedKeyboardAnimation()
  const noKeyboard = useSharedValue(0)
  // Guarded for mocks that return nothing.
  const keyboardNow = keyboard?.height ?? noKeyboard
  const { open, goal, height: panelHeight, searching } = useLiftingPanel()

  // A chat can open over a keyboard that is up already, which nothing announces: lifted only once the
  // UI thread had looked, it was drawn behind the keyboard for a frame.
  const [opened] = useState(() => -(keyboardNow.get?.() ?? 0))
  // The keyboard's height, and where it is on its way to.
  const height = useSharedValue(opened)
  const target = useSharedValue(opened)
  const isMoving = useSharedValue(false)
  const isDragged = useSharedValue(false)
  // It may have moved between that and the first event the chat gets to hear.
  useAnimatedReaction(
    () => keyboardNow.value,
    (current, previous) => {
      if (previous != null)
        return
      height.set(-current)
      target.set(-current)
    }
  )
  const liftOf = (keyboardHeight: number, panelOpen: number, panel: number, isSearching: boolean) => {
    'worklet'
    const keyboardLift = Math.max(0, keyboardHeight - offset)
    return Math.max(keyboardLift, panelLift({ open: panelOpen, height: panel, isSearching, keyboard: keyboardLift }))
  }
  const lift = useDerivedValue(() => liftOf(height.value, open.value, panelHeight.value, searching.value > 0))
  const composerRef = useAnimatedRef<Animated.View>()
  const probeRef = useAnimatedRef<Animated.View>()
  const probePlace = useSharedValue(0)
  const departure = useSharedValue<Departure | null>(null)
  // iOS: whether the chat goes along with the keyboard frame by frame.
  const isFollowing = useSharedValue(false)
  const onStart = (event: NativeEvent) => {
    'worklet'
    target.set(event.height)
    isMoving.set(true)
    if (!isIOS) {
      isDragged.set(false)
      return
    }

    const before = departure.get()
    if (before?.event !== event) {
      departure.set({
        event,
        isDecided: false,
        height: height.get(),
        open: open.get(),
        lift: lift.get(),
        top: measure(composerRef)?.pageY,
        probed: measure(probeRef)?.pageX,
      })
      isFollowing.set(true)
      // Always on: back and forth it could come to where it still shows.
      probePlace.set(probePlace.get() + 1)
      return
    }

    // A panel that closes under the keyboard goes down with it, rather than after it.
    const isPanelLeaving = event.height === 0 && goal.get() === 0 && before.open > 0
    if (!before.isDecided) {
      departure.set({ ...before, isDecided: true })
      if (isHeldBack({ before: before.probed, after: measure(probeRef)?.pageX, by: 1 })) {
        if (isPanelLeaving)
          open.set(withTiming(0, PANEL_SWITCH))
        return
      }
      // iOS says where the keyboard will be, and takes everything there by itself. A keyboard let go
      // of by the finger goes the rest of the way there while the list is still on its own.
      isFollowing.set(false)
      height.set(event.height)
      if (isPanelLeaving)
        open.set(0)
      return
    }

    // React may have become busy since the probe.
    if (isFollowing.get() || !isHeldBack({ before: before.top, after: measure(composerRef)?.pageY, by: lift.get() - before.lift }))
      return
    isFollowing.set(true)
    height.set(before.height)
    if (isPanelLeaving) {
      open.set(before.open)
      open.set(withTiming(0, PANEL_SWITCH))
    }
  }
  // Told three times of each start, in no certain order: Reanimated works out the styles and commits
  // them after every handler, so each one finds out what has become of the last one's change.
  useKeyboardHandler({ onStart }, [])
  useKeyboardHandler({ onStart }, [])
  useKeyboardHandler({
    onStart,
    onMove: event => {
      'worklet'
      if (!isIOS)
        height.set(event.height)
      else if (isFollowing.get())
        height.set(furtherOn(height.get(), event.height, target.get()))
    },
    onInteractive: event => {
      'worklet'
      isDragged.set(!isIOS || event.height < target.get())
      height.set(event.height)
    },
    onEnd: event => {
      'worklet'
      target.set(event.height)
      height.set(event.height)
      isMoving.set(false)
      isDragged.set(false)
    },
  }, [])

  const liftTarget = useDerivedValue(() => liftOf(target.value, goal.value, panelHeight.value, searching.value > 0))
  const lastRoom = useSharedValue(0)
  const room = useDerivedValue(() => {
    const next = roomForLift({ room: lastRoom.value, lift: lift.value, target: liftTarget.value })
    lastRoom.set(next)
    return next
  })

  return { offset, lift, target: liftTarget, room, panel: { open, goal, height: panelHeight, searching }, isMoving, isDragged, composerRef, probe: { ref: probeRef, place: probePlace } }
}

/** A transform that moves a view up with the keyboard; none outside a chat. */
export function useKeyboardLiftStyle () {
  const context = useKeyboardLiftContext()
  const none = useSharedValue(0)
  const lift = context?.lift ?? none
  return useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }))
}

/** Lays its children over the parent, moved up with the keyboard; touches pass through. */
export function KeyboardLiftedOverlay ({ children }: { children: React.ReactNode }) {
  const style = useKeyboardLiftStyle()
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents='box-none'>
      {children}
    </Animated.View>
  )
}

/**
 * Lays its children over the part of the parent that shows above the lifted composer, so what is
 * centred there stays in sight; touches pass through.
 */
export function AboveComposerOverlay ({ children }: { children: React.ReactNode }) {
  const context = useKeyboardLiftContext()
  const none = useSharedValue(0)
  const lift = context?.lift ?? none
  const style = useAnimatedStyle(() => ({ bottom: lift.value }))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents='box-none'>
      {children}
    </Animated.View>
  )
}

interface KeyboardLiftedProps {
  children: React.ReactNode
  style?: React.ComponentProps<typeof Animated.View>['style']
  viewRef?: AnimatedRef<Animated.View>
}

/** Moves its children up with the keyboard, in place in the layout. */
export function KeyboardLifted ({ children, style, viewRef }: KeyboardLiftedProps) {
  const liftStyle = useKeyboardLiftStyle()
  return (
    <Animated.View ref={viewRef} style={[style, liftStyle]} collapsable={false}>
      {children}
    </Animated.View>
  )
}

interface KeyboardLiftProbeProps {
  viewRef: AnimatedRef<Animated.View>
  place: SharedValue<number>
}

/** The view the lift tries on iOS whether its changes get to the screen (`useKeyboardLift`). */
export function KeyboardLiftProbe ({ viewRef, place }: KeyboardLiftProbeProps) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: place.value }] }))
  if (Platform.OS !== 'ios')
    return null
  return <Animated.View ref={viewRef} style={[styles.probe, style]} pointerEvents='none' collapsable={false} />
}

/**
 * Cuts its children off at the composer's top edge as the keyboard lifts it, with no layout: the
 * clip moves up with the keyboard and its content moves back down by as much, so the rows stay
 * put and only what would show under and around the lifted composer is hidden - the list still
 * reaches down to where the composer sits with the keyboard closed.
 */
export function KeyboardLiftClip ({ children }: { children: React.ReactNode }) {
  const context = useKeyboardLiftContext()
  const none = useSharedValue(0)
  const lift = context?.lift ?? none
  const clipStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }))
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }))
  if (!context)
    return children
  return (
    <Animated.View style={[styles.clip, clipStyle]} collapsable={false}>
      <Animated.View style={[styles.fill, contentStyle]} collapsable={false}>
        {children}
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  clip: {
    flex: 1,
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
  },
  probe: {
    position: 'absolute',
    width: 0,
    height: 0,
  },
})
