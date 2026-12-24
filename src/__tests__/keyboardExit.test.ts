import { Platform } from 'react-native'

import { dismissKeyboardThen } from '../components/keyboardExit'
import { keyboardUp } from './keyboardUp'

/** A press that sends the keyboard away and changes the screen. */
const setup = ({ os, isUp }: { os: typeof Platform.OS, isUp?: boolean }) => {
  const order: string[] = []
  jest.replaceProperty(Platform, 'OS', os)
  return {
    order,
    change: () => {
      order.push('changed')
    },
    ...keyboardUp({
      isUp,
      onDismiss: () => {
        order.push('dismissed')
      },
    }),
  }
}

describe('dismissKeyboardThen', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('changes the screen once the keyboard has set out on iOS, and once only', () => {
    const { order, change, says } = setup({ os: 'ios' })
    dismissKeyboardThen(change)
    expect(order).toEqual(['dismissed'])
    says('keyboardWillHide')
    expect(order).toEqual(['dismissed', 'changed'])
    says('keyboardWillHide')
    jest.runAllTimers()
    expect(order).toEqual(['dismissed', 'changed'])
  })

  it('changes it at once with no keyboard up', () => {
    const { order, change } = setup({ os: 'ios', isUp: false })
    dismissKeyboardThen(change)
    expect(order).toEqual(['dismissed', 'changed'])
  })

  it('changes it at once on Android, where the chat follows the keyboard down', () => {
    const { order, change } = setup({ os: 'android' })
    dismissKeyboardThen(change)
    expect(order).toEqual(['dismissed', 'changed'])
  })

  it('changes it on Android with the keyboard down when it is to be out of the way', () => {
    const { order, change, says } = setup({ os: 'android' })
    dismissKeyboardThen(change, { isDownFirst: true })
    says('keyboardWillHide')
    expect(order).toEqual(['dismissed'])
    says('keyboardDidHide')
    expect(order).toEqual(['dismissed', 'changed'])
  })

  it('does not wait for long on a keyboard that says nothing', () => {
    const { order, change } = setup({ os: 'ios' })
    dismissKeyboardThen(change)
    jest.advanceTimersByTime(100)
    expect(order).toEqual(['dismissed', 'changed'])
  })

  it('leaves the screen alone once called off', () => {
    const { order, change, says } = setup({ os: 'ios' })
    dismissKeyboardThen(change)()
    says('keyboardWillHide')
    jest.runAllTimers()
    expect(order).toEqual(['dismissed'])
  })
})
