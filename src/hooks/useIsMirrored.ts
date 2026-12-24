import { createContext, useContext } from 'react'
import { I18nManager } from 'react-native'

import { useIsRTL } from './useIsRTL'

/** Which way React Native lays out the views below, where that is not the app's own direction. */
export const NativeRTLContext = createContext<boolean | null>(null)

/**
 * Whether a component has to mirror its layout itself: `row`, `left` and `right`, `textAlign`.
 *
 * In an app that is right-to-left itself React Native mirrors all of those, and mirrored here as well
 * they were back where they started. What is computed in screen coordinates, such as a translation, goes
 * by `useIsRTL`: React Native never mirrors that.
 */
export function useIsMirrored (): boolean {
  const isNativeRTL = useContext(NativeRTLContext) ?? I18nManager.isRTL
  return useIsRTL() !== isNativeRTL
}
