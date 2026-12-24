import { useMemo } from 'react'
import { StyleProp, StyleSheet, ViewStyle } from 'react-native'
import { SharedValue, useDerivedValue } from 'react-native-reanimated'

import { neededHeight } from './listFrameHold'

/** The padding a content style adds at its top and bottom together; `Infinity` for one not in points. */
export function contentPadding (style: StyleProp<ViewStyle>) {
  const { padding, paddingVertical = padding, paddingTop = paddingVertical, paddingBottom = paddingVertical } = StyleSheet.flatten(style) ?? {}
  const points = (value: typeof paddingTop) => typeof value === 'number' ? value : value == null ? 0 : Infinity
  return points(paddingTop) + points(paddingBottom)
}

interface NeededHeightInputs {
  rowsHeight: SharedValue<number>
  headerSize: SharedValue<number>
  footerSize: SharedValue<number>
  contentContainerStyle: StyleProp<ViewStyle>
}

/** The height the list's rows need (`neededHeight`). */
export function useNeededHeight ({ rowsHeight, headerSize, footerSize, contentContainerStyle }: NeededHeightInputs) {
  const padding = useMemo(() => contentPadding(contentContainerStyle), [contentContainerStyle])
  return useDerivedValue(() => neededHeight({
    rows: rowsHeight.value,
    header: headerSize.value,
    footer: footerSize.value,
    padding,
  }))
}
