import { Platform } from 'react-native'

/**
 * A style that lays a view out in `direction` whatever the app's own is. In a browser it goes by
 * `writingDirection`: React Native Web takes `direction` out of a style sheet, with an error (#83).
 */
export const layoutDirection = (direction: 'ltr' | 'rtl') =>
  (Platform.OS === 'web' ? { writingDirection: direction } : { direction }) as { direction: 'ltr' | 'rtl' }
