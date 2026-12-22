import * as GestureHandler from 'react-native-gesture-handler'

import { error } from './logging'

/**
 * Package managers only warn about a peer that is too old, and with gesture-handler 2 (what Expo
 * SDK 57 and older install) the first message then crashes with "usePanGesture is not a function",
 * which says nothing about the cause (#75).
 */
export function checkPeerVersions () {
  if (typeof (GestureHandler as { usePanGesture?: unknown }).usePanGesture !== 'function')
    error(
      'react-native-gesture-handler 3 or newer is required, and an older one is installed.',
      'Install it with `npx expo install react-native-gesture-handler@^3` (or yarn / npm) and rebuild the app.',
      'See https://kesha-antonov.com/react-native-chat/troubleshooting'
    )
}

checkPeerVersions()
