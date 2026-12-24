import { Keyboard, Platform } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'

// Longer than the keyboard takes to set out, and to go down, in case it never says it did.
const SET_OUT_TIMEOUT_MS = 100
const DOWN_TIMEOUT_MS = 500

interface Options {
  /** On Android, wait until the keyboard is down: for a window that opens over it. */
  isDownFirst?: boolean
}

/**
 * Sends the keyboard away and calls `then`, which changes what is on screen, when that no longer gets
 * in the keyboard's way. Returns a cancel.
 *
 * iOS animates along with the keyboard what moves in the moment it sets out, as the chat's lift does.
 * But Reanimated puts nothing on screen while React is changing what is there: when the same press
 * also opened a menu or took the emoji search away, the composer and the rows missed that moment, and
 * dropped the whole way in one frame. The event used here comes after the lift has moved.
 */
export function dismissKeyboardThen (then: () => void, { isDownFirst = false }: Options = {}) {
  const isIOS = Platform.OS === 'ios'
  const isWaiting = Keyboard.isVisible() && (isIOS || (isDownFirst && Platform.OS === 'android'))
  if (!isWaiting) {
    Keyboard.dismiss()
    then()
    return () => {}
  }

  const stop = () => {
    subscription.remove()
    clearTimeout(timeout)
  }
  const finish = () => {
    stop()
    then()
  }
  const subscription = KeyboardEvents.addListener(isIOS ? 'keyboardWillHide' : 'keyboardDidHide', finish)
  const timeout = setTimeout(finish, isIOS ? SET_OUT_TIMEOUT_MS : DOWN_TIMEOUT_MS)
  Keyboard.dismiss()
  return stop
}
