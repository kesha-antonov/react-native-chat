import React, { useCallback, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Animated, {
  Easing,
  Extrapolation,
  ReduceMotion,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { useAnimatedPresence } from '../hooks/useAnimatedPresence'
import { useLabels } from '../hooks/useLabels'
import { useThemedStyles } from '../hooks/useTheme'
import { measureInWindow } from '../measureInWindow'
import { ChatTheme } from '../Theme'
import { PLAYBACK_RATE_PRESETS, nextPlaybackRate, setPlaybackRate } from './mediaPlayback'

const MENU_WIDTH = 120
const MENU_ROW_HEIGHT = 40

// The presets pop out of the pill like the message context menu does.
const MENU_SPRING = { damping: 20, stiffness: 360, mass: 0.8, reduceMotion: ReduceMotion.System }
const MENU_OUT = { duration: 160, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }

export interface PlaybackSpeedPillProps {
  rate: number
}

const formatRate = (rate: number) => `${Number(rate.toFixed(2))}x`

/**
 * The speed pill on a voice note: a tap cycles 1x / 1.5x / 2x, a long press
 * opens the speed presets. The speed is shared by
 * every note.
 */
export function PlaybackSpeedPill ({ rate }: PlaybackSpeedPillProps) {
  const styles = useThemedStyles(createStyles)
  const labels = useLabels()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const pillRef = useRef<React.ComponentRef<typeof View>>(null)
  const [anchor, setAnchor] = useState<{ x: number, y: number } | null>(null)
  // The menu keeps its spot while it animates out after `anchor` is cleared.
  const [lastAnchor, setLastAnchor] = useState<{ x: number, y: number } | null>(null)
  const shownAnchor = anchor ?? lastAnchor

  const appear = useSharedValue(0)
  const animateIn = useCallback(() => {
    appear.set(withSpring(1, MENU_SPRING))
  }, [appear])
  const animateOut = useCallback((onDone: () => void) => {
    appear.set(withTiming(0, MENU_OUT, finished => {
      if (finished)
        runOnJS(onDone)()
    }))
  }, [appear])
  const { isMounted, close } = useAnimatedPresence(!!anchor, animateIn, animateOut)

  const cycle = useCallback(() => {
    setPlaybackRate(nextPlaybackRate(rate))
  }, [rate])

  const openMenu = useCallback(() => {
    measureInWindow(pillRef.current, (x, y, width, height) => {
      const next = { x: x + width / 2, y: y + height }
      setAnchor(next)
      setLastAnchor(next)
    })
  }, [])

  const clearAnchor = useCallback(() => setAnchor(null), [])
  const closeMenu = useCallback(() => close(clearAnchor), [close, clearAnchor])

  const pick = useCallback((next: number) => {
    setPlaybackRate(next)
    close(clearAnchor)
  }, [close, clearAnchor])

  const menuHeight = PLAYBACK_RATE_PRESETS.length * MENU_ROW_HEIGHT
  // Below the pill when it fits, above it otherwise, always on screen.
  const isBelow = !!shownAnchor && shownAnchor.y + menuHeight + 8 < windowHeight
  const menuTop = shownAnchor
    ? (isBelow ? shownAnchor.y + 4 : Math.max(8, shownAnchor.y - menuHeight - 24))
    : 0
  const menuLeft = shownAnchor
    ? Math.max(8, Math.min(windowWidth - MENU_WIDTH - 8, shownAnchor.x - MENU_WIDTH / 2))
    : 0
  // Grow out of the edge that faces the pill, at the pill's x.
  const originX = shownAnchor ? shownAnchor.x - menuLeft : MENU_WIDTH / 2

  const menuStyle = useAnimatedStyle(() => ({
    opacity: interpolate(appear.value, [0, 0.5], [0, 1], Extrapolation.CLAMP),
    transform: [{ scale: 0.6 + 0.4 * appear.value }],
  }))

  return (
    <>
      <Pressable
        ref={pillRef}
        onPress={cycle}
        onLongPress={openMenu}
        accessibilityRole='button'
        accessibilityLabel={labels.playbackSpeed.replace('{rate}', formatRate(rate))}
        accessibilityHint={labels.playbackSpeedHint}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={[styles.pill, rate !== 1 && styles.pillActive]}
      >
        <Text style={[styles.pillText, rate !== 1 && styles.pillTextActive]}>{formatRate(rate)}</Text>
      </Pressable>

      <Modal visible={isMounted} transparent animationType='none' onRequestClose={closeMenu}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityLabel={labels.close}>
          <Animated.View
            style={[
              styles.menu,
              { top: menuTop, left: menuLeft, transformOrigin: [originX, isBelow ? 0 : menuHeight + 8, 0] },
              menuStyle,
            ]}
          >
            {PLAYBACK_RATE_PRESETS.map(preset => (
              <Pressable
                key={preset}
                onPress={() => pick(preset)}
                accessibilityRole='button'
                accessibilityState={{ selected: preset === rate }}
                style={styles.menuRow}
              >
                <Text style={[styles.menuText, preset === rate && styles.menuTextSelected]}>
                  {formatRate(preset)}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
        </Pressable>
      </Modal>
    </>
  )
}

const createStyles = (theme: ChatTheme) => StyleSheet.create({
  // The rate in 10dp bold inside a 1.6dp
  // outline with 3dp corners and 3dp either side, drawn in the close
  // button's gray at 1x and in the accent otherwise.
  pill: {
    paddingHorizontal: 3,
    borderWidth: 1.6,
    borderRadius: 3,
    borderColor: theme.colors.placeholder,
  },
  pillActive: {
    borderColor: theme.colors.accent,
  },
  pillText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
    color: theme.colors.placeholder,
  },
  pillTextActive: {
    color: theme.colors.accent,
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 12,
    paddingVertical: 4,
    backgroundColor: theme.colors.inputBackground,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  menuRow: {
    height: MENU_ROW_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  menuText: {
    fontSize: 15,
    color: theme.colors.inputText,
  },
  menuTextSelected: {
    color: theme.colors.accent,
    fontWeight: '600',
  },
})
