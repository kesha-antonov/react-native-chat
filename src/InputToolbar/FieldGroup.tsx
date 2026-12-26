import React, { useEffect, useMemo } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

import { useIsMirrored } from '../hooks/useIsMirrored'
import { useIsRTL } from '../hooks/useIsRTL'
import { useThemedStyles } from '../hooks/useTheme'
import { ATTACH_HIDE } from './animations'
import { createStyles } from './styles'
import { useFieldAway } from './useFieldAway'

/** The paperclip steps aside while there is text, unless `isAttachButtonAlwaysVisible` keeps it. */
export function useAttachStyle (isAttachHidden: boolean) {
  const attachShown = useSharedValue(isAttachHidden ? 0 : 1)
  useEffect(() => {
    attachShown.value = withTiming(isAttachHidden ? 0 : 1, ATTACH_HIDE)
  }, [isAttachHidden, attachShown])
  return useAnimatedStyle(() => ({
    opacity: attachShown.value,
    transform: [{ scale: 0.5 + 0.5 * attachShown.value }],
  }))
}

interface FieldGroupProps {
  emojiFragment: React.ReactNode
  composerFragment: React.ReactNode
  actionsFragment: React.ReactNode
  videoFragment: React.ReactNode
  /** The paperclip's step aside while there is text. */
  attachStyle: ReturnType<typeof useAttachStyle>
  isAttachHidden: boolean
  /** No take covers the field. */
  isShown: boolean
  /** How and when the last take ended. */
  lastExit: { reason: 'send' | 'cancel', at: number }
}

/**
 * The field inside the island: [emoji 44] [text] [attach 44], and the inset camera. A take only
 * hides it, so the composer keeps its height, its focus and the keyboard.
 */
export function FieldGroup ({
  emojiFragment,
  composerFragment,
  actionsFragment,
  videoFragment,
  attachStyle,
  isAttachHidden,
  isShown,
  lastExit,
}: FieldGroupProps) {
  const styles = useThemedStyles(createStyles)
  const isRTL = useIsRTL()
  const isMirrored = useIsMirrored()
  const { emojiAwayStyle, attachAwayStyle, textAwayStyle } = useFieldAway({ isShown, lastExit, isRTL })

  const fieldGroupStyles = useMemo(() => [
    styles.fieldGroup,
    isMirrored && styles.rowReverse,
  ], [styles, isMirrored])

  return (
    <View
      style={fieldGroupStyles}
      // A native view from the start: created as a take begins, it would move the text input into
      // itself, and a moved input loses its focus.
      collapsable={false}
      // Not `none`: on iOS that ends the focus of a text input inside, and the keyboard closes.
      pointerEvents={isShown ? 'auto' : 'box-only'}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'auto' : 'no-hide-descendants'}
    >
      {emojiFragment && <Animated.View style={emojiAwayStyle}>{emojiFragment}</Animated.View>}
      <Animated.View
        style={[
          styles.composerSlot,
          !emojiFragment && (isMirrored ? styles.composerSlotEndInset : styles.composerSlotStartInset),
          !actionsFragment && !videoFragment && (isMirrored ? styles.composerSlotStartInset : styles.composerSlotEndInset),
          textAwayStyle,
        ]}
      >
        {composerFragment}
      </Animated.View>
      {actionsFragment && (
        <Animated.View style={attachAwayStyle}>
          <Animated.View style={attachStyle} pointerEvents={isAttachHidden ? 'none' : 'auto'}>
            {actionsFragment}
          </Animated.View>
        </Animated.View>
      )}
      {videoFragment}
    </View>
  )
}
