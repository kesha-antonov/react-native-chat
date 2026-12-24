import { Keyboard } from 'react-native'
import { KeyboardEvents } from 'react-native-keyboard-controller'

/**
 * Has the system keyboard up for a test. `says` is the keyboard's own word on what it does, as
 * keyboard-controller passes it on; `onDismiss` is called when the app sends it away.
 */
export const keyboardUp = ({ isUp = true, onDismiss = () => {} }: { isUp?: boolean, onDismiss?: () => void } = {}) => {
  const listeners: Record<string, Set<(event: object) => void>> = {}
  jest.spyOn(Keyboard, 'isVisible').mockReturnValue(isUp)
  jest.spyOn(Keyboard, 'dismiss').mockImplementation(onDismiss)
  jest.mocked(KeyboardEvents.addListener).mockImplementation(((name: string, listener: (event: object) => void) => {
    listeners[name] = (listeners[name] ?? new Set()).add(listener)
    return { remove: () => listeners[name].delete(listener) }
  }) as never)
  return {
    says: (name: string, event = {}) => [...listeners[name] ?? []].forEach(listener => listener(event)),
  }
}
