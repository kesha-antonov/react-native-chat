import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BackHandler, Keyboard, Platform, StyleSheet } from 'react-native'
import { KeyboardEvents, useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CustomRenderer } from '../components/CustomRenderer'
import { dismissKeyboardThen } from '../components/keyboardExit'
import { PANEL_SWITCH, useKeyboardLiftContext, useLiftingPanel } from '../components/keyboardLift'
import { isSearchOver, SEARCH_MODE_HEIGHT } from '../components/liftPlan'
import { useThemedStyles } from '../hooks/useTheme'
import { ChatTheme } from '../Theme'
import { EmojiGrid } from './EmojiGrid'
import { EmojiCategoryKey, emojiRecents } from './emojiStore'

/*
 * The in-app emoji keyboard: the panel takes the system keyboard's place at the last keyboard
 * height (200 before one was seen), so switching keyboard <-> emoji keeps the composer still;
 * from nothing it slides up over 250ms on the list's move curve. The panel is a sheet with 29
 * top corners under the floating composer.
 */
const SHEET_RADIUS = 29

// The panel's search has the system keyboard, or is over and the keyboard has not left yet.
const SEARCHING = 1
const SEARCH_ENDING = 2

// A browser never says its keyboard is up, so on web the panel does not wait for that.
const isWeb = () => Platform.OS === 'web'

// How long the panel waits for the system keyboard to start coming up in its place. With a hardware
// keyboard attached it never does; one that is slow to start is on its way well before this.
const KEYBOARD_WAIT_MS = 800

// The last system keyboard height, shared by every chat.
let lastKeyboardHeight = 0

/** Props for a custom `emojiKeyboard.renderEmojiKeyboard`. */
export interface EmojiKeyboardRenderProps {
  /** Insert an emoji at the caret. */
  onSelect: (emoji: string) => void
  /** Delete the character before the caret. */
  onBackspace: () => void
  /** Go back to the system keyboard. */
  onClose: () => void
  /** The panel's height, including the bottom inset. */
  height: number
  /** The bottom inset (home indicator) the content should keep clear of. */
  bottomInset: number
}

/**
 * The built-in emoji keyboard (`Chat`'s `emojiKeyboard` prop). It is on by default; the emoji
 * button opens it in the system keyboard's place.
 */
export interface EmojiKeyboardProps {
  /** Show the emoji button and its keyboard. Default true. */
  isEnabled?: boolean
  /** Fixed column count; by default as many 45pt columns as fit (8 on a phone). */
  columns?: number
  /** Which tabs to offer, in order. Default: all. */
  categories?: EmojiCategoryKey[]
  /**
   * Recents (by use count, at most 48). `false` hides them. They persist through
   * `@react-native-async-storage/async-storage` when it is installed, under `storageKey`.
   */
  recents?: boolean | { isEnabled?: boolean, storageKey?: string, isPersisted?: boolean }
  /** Show search. Default true. */
  isSearchEnabled?: boolean
  /** Draw your own keyboard in the panel instead of the built-in grid. */
  renderEmojiKeyboard?: (props: EmojiKeyboardRenderProps) => React.ReactNode
}

export const resolveEmojiKeyboard = (value: boolean | EmojiKeyboardProps | undefined): EmojiKeyboardProps | null => {
  if (value === false)
    return null
  if (value === true || value === undefined)
    return {}
  return value.isEnabled === false ? null : value
}

interface UseEmojiKeyboardOptions {
  isEnabled: boolean
  focusComposer: () => void
  defaultHeight: number
}

export interface EmojiKeyboardController {
  /** The emoji panel is up (the button shows the keyboard icon). */
  isOpen: boolean
  /** The panel has been opened at least once, so it is mounted. */
  isMounted: boolean
  /** The panel's search field has the system keyboard. */
  isSearching: boolean
  toggle: () => void
  close: () => void
  /** The composer took focus: the system keyboard replaces the panel. */
  onComposerFocus: () => void
  onSearchModeChange: (isSearching: boolean) => void
  /** 0 closed, 1 open, on the UI thread. */
  open: SharedValue<number>
  /** Where `open` is on its way to. */
  goal: SharedValue<number>
  /** Above 0 while the search has the system keyboard, until that has left. */
  searching: SharedValue<number>
  panelHeight: number
}

export function useEmojiKeyboard ({ isEnabled, focusComposer, defaultHeight }: UseEmojiKeyboardOptions): EmojiKeyboardController {
  const insets = useSafeAreaInsets()
  const keyboardLift = useKeyboardLiftContext()
  const keyboard = useReanimatedKeyboardAnimation()
  const fallbackProgress = useSharedValue(0)
  const keyboardProgress = keyboard?.progress ?? fallbackProgress
  // In a chat the composer's lift is worked out from these, and they are kept with it.
  const ownPanel = useLiftingPanel()
  const { open, goal, height: liftHeight, searching } = keyboardLift?.panel ?? ownPanel
  const liftOffset = keyboardLift?.offset ?? 0

  const [isOpen, setIsOpen] = useState(false)
  const [isMounted, setIsMounted] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [panelHeight, setPanelHeight] = useState(() => lastKeyboardHeight || defaultHeight + insets.bottom)
  useLayoutEffect(() => {
    liftHeight.set(Math.max(0, panelHeight - liftOffset))
  }, [liftHeight, panelHeight, liftOffset])
  const isOpenRef = useRef(false)
  useLayoutEffect(() => {
    isOpenRef.current = isOpen
  })
  // The composer asked for the system keyboard; the panel goes once it is up.
  const awaitingKeyboardRef = useRef(false)
  const awaitingTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  const finishClose = useCallback((animated: boolean) => {
    awaitingKeyboardRef.current = false
    clearTimeout(awaitingTimerRef.current)
    goal.set(0)
    open.set(animated ? withTiming(0, PANEL_SWITCH) : 0)
    if (searching.get() > 0)
      searching.set(SEARCH_ENDING)
    setIsSearching(false)
    setIsOpen(false)
  }, [goal, open, searching])
  const still = useSharedValue(false)
  const isKeyboardMoving = keyboardLift?.isMoving ?? still
  useAnimatedReaction(
    () => searching.value === SEARCH_ENDING && isSearchOver({
      open: open.value,
      progress: keyboardProgress.value,
      isKeyboardMoving: isKeyboardMoving.value,
    }),
    isOver => {
      if (isOver)
        searching.set(0)
    }
  )

  const awaitKeyboard = useCallback(() => {
    awaitingKeyboardRef.current = true
    clearTimeout(awaitingTimerRef.current)
    awaitingTimerRef.current = setTimeout(() => {
      if (awaitingKeyboardRef.current && keyboardProgress.get() === 0)
        finishClose(true)
    }, KEYBOARD_WAIT_MS)
  }, [finishClose, keyboardProgress])
  useEffect(() => () => clearTimeout(awaitingTimerRef.current), [])

  useEffect(() => {
    const show = KeyboardEvents.addListener('keyboardDidShow', event => {
      if (event?.height > 0) {
        lastKeyboardHeight = event.height
        // Not while the panel is showing: it would jump. It takes the new height next time.
        if (!isOpenRef.current || awaitingKeyboardRef.current)
          setPanelHeight(event.height)
      }
      if (awaitingKeyboardRef.current)
        finishClose(true)
    })
    return () => show?.remove?.()
  }, [finishClose])

  // Android's back closes the panel first.
  useEffect(() => {
    if (!isOpen || Platform.OS !== 'android')
      return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      finishClose(true)
      return true
    })
    return () => subscription.remove()
  }, [isOpen, finishClose])

  const toggle = useCallback(() => {
    if (!isEnabled)
      return

    if (isOpenRef.current) {
      // Back to the system keyboard: the panel stays under it until the keyboard is up.
      awaitKeyboard()
      focusComposer()
      if (isWeb())
        finishClose(true)
      return
    }

    emojiRecents.load()
    emojiRecents.sort()
    if (lastKeyboardHeight > 0) {
      setPanelHeight(lastKeyboardHeight)
      liftHeight.set(Math.max(0, lastKeyboardHeight - liftOffset))
    }
    setIsMounted(true)
    setIsOpen(true)
    goal.set(1)
    const isKeyboardUp = keyboardProgress.get() > 0.5
    if (isKeyboardUp) {
      // The panel takes the keyboard's exact place while the keyboard leaves: it lifts the composer
      // by as much, so nothing moves.
      open.set(1)
      Keyboard.dismiss()
    } else {
      open.set(withTiming(1, PANEL_SWITCH))
    }
  }, [isEnabled, focusComposer, awaitKeyboard, finishClose, keyboardProgress, open, goal, liftHeight, liftOffset])

  const close = useCallback(() => {
    if (!isOpenRef.current)
      return
    if (keyboardProgress.get() <= 0.5) {
      finishClose(true)
      return
    }
    goal.set(0)
    dismissKeyboardThen(() => finishClose(true))
  }, [finishClose, goal, keyboardProgress])

  const onComposerFocus = useCallback(() => {
    if (!isOpenRef.current)
      return
    awaitKeyboard()
    // Moving focus from the panel's search keeps the keyboard up, so nothing will announce it. On
    // iOS the progress is at its end as soon as the keyboard sets out: one on its way does.
    const isKeyboardUp = keyboardProgress.get() > 0.9 && !isKeyboardMoving.get()
    if (isWeb() || searching.get() === SEARCHING || isKeyboardUp)
      finishClose(true)
  }, [awaitKeyboard, finishClose, keyboardProgress, searching, isKeyboardMoving])

  const onSearchModeChange = useCallback((next: boolean) => {
    searching.set(next ? SEARCHING : SEARCH_ENDING)
    setIsSearching(next)
  }, [searching])

  return {
    isOpen,
    isMounted: isMounted && isEnabled,
    isSearching,
    toggle,
    close,
    onComposerFocus,
    onSearchModeChange,
    open,
    goal,
    searching,
    panelHeight,
  }
}

interface EmojiKeyboardPanelProps {
  controller: EmojiKeyboardController
  config: EmojiKeyboardProps
  onSelect: (emoji: string) => void
  onBackspace: () => void
  /** The composer's padding for the home indicator, which the panel covers in a chat. */
  composerInset?: number
}

/**
 * The panel in the system keyboard's place.
 *
 * In a chat it takes no space: it hangs below the composer, which rides up on the larger of the
 * keyboard's lift and the one the panel asks for (`panelLift`). The panel is as tall as the
 * last keyboard, so trading the two lifts the composer by the same amount and nothing moves - as
 * a spacer under the composer it changed the composer's height every frame and the list jumped.
 *
 * Outside a chat it is the space under the composer the panel fills: the panel's share of the
 * bottom, less whatever the system keyboard already covers.
 */
export function EmojiKeyboardPanel ({ controller, config, onSelect, onBackspace, composerInset = 0 }: EmojiKeyboardPanelProps) {
  const styles = useThemedStyles(createStyles)
  const insets = useSafeAreaInsets()
  const keyboard = useReanimatedKeyboardAnimation()
  const fallbackHeight = useSharedValue(0)
  const keyboardHeight = keyboard?.height ?? fallbackHeight
  const { open, goal, searching, panelHeight, isMounted } = controller
  const isInChat = useKeyboardLiftContext() != null

  // Gone with its composer, it lifts nothing any more.
  useEffect(() => () => {
    goal.set(0)
    open.set(0)
    searching.set(0)
  }, [goal, open, searching])

  const spacerStyle = useAnimatedStyle(() => {
    const covered = Math.max(0, -keyboardHeight.value)
    const height = searching.value > 0
      ? Math.max(SEARCH_MODE_HEIGHT, panelHeight - covered) * open.value
      : Math.max(0, open.value * panelHeight - covered)
    return { height }
  })
  // Hidden once closed: the translucent system keyboard would show it through.
  const panelStyle = useAnimatedStyle(() => ({ opacity: open.value > 0 ? 1 : 0 }))

  // Recents and skin tones follow the app's choice of storage.
  const recents = config.recents
  const recentsConfig = typeof recents === 'object' ? recents : null
  useEffect(() => {
    emojiRecents.configure({ storageKey: recentsConfig?.storageKey, isPersisted: recentsConfig?.isPersisted })
  }, [recentsConfig?.storageKey, recentsConfig?.isPersisted])

  if (!isMounted)
    return null

  const isRecentsEnabled = recents === false ? false : recentsConfig?.isEnabled !== false
  const renderProps: EmojiKeyboardRenderProps = {
    onSelect,
    onBackspace,
    onClose: controller.close,
    height: panelHeight,
    bottomInset: insets.bottom,
  }

  return (
    <Animated.View
      style={isInChat
        ? [styles.hanging, { height: panelHeight, marginTop: -composerInset }]
        : [styles.spacer, spacerStyle]}
      pointerEvents='box-none'
    >
      <Animated.View
        testID='emoji-keyboard'
        style={[styles.panel, { height: panelHeight }, panelStyle]}
        pointerEvents={controller.isOpen ? 'auto' : 'none'}
      >
        {config.renderEmojiKeyboard
          ? <CustomRenderer render={config.renderEmojiKeyboard} props={renderProps} />
          : (
            <EmojiGrid
              variant='keyboard'
              onSelect={onSelect}
              onBackspace={onBackspace}
              columns={config.columns}
              categories={config.categories}
              isRecentsEnabled={isRecentsEnabled}
              isSearchEnabled={config.isSearchEnabled !== false}
              onSearchModeChange={controller.onSearchModeChange}
              isOpen={controller.isOpen}
              bottomInset={insets.bottom}
            />
          )}
      </Animated.View>
    </Animated.View>
  )
}

const createStyles = (theme: ChatTheme) => StyleSheet.create({
  // Unclipped: the panel hangs below it, under the keyboard or off screen, and is revealed.
  spacer: {
    overflow: 'visible',
  },
  // Below the composer, over its home-indicator padding, out of the layout.
  hanging: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
  },
  panel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    backgroundColor: theme.emojiKeyboard.background,
    overflow: 'hidden',
    paddingTop: 4,
  },
})
