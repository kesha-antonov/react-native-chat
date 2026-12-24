import { Platform, View } from 'react-native'

import { measureInWindow } from '../measureInWindow'

type HostView = React.ComponentRef<typeof View>

const os = Object.getOwnPropertyDescriptor(Platform, 'OS')!
const node = ({ inWindow, inApp }: { inWindow: number, inApp: number }) => ({
  measureInWindow: (done: (...box: number[]) => void) => done(0, inWindow, 400, 700),
  measure: (done: (...box: number[]) => void) => done(0, 0, 400, 700, 0, inApp),
}) as unknown as HostView

const top = (place: { inWindow: number, inApp: number }) => {
  let top: number | undefined
  measureInWindow(node(place), (_x, y) => {
    top = y
  })
  return top
}

describe('where a view is in the window', () => {
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', os)
  })
  const setOS = (value: string) => Object.defineProperty(Platform, 'OS', { configurable: true, value })

  // React Native before 0.86 (Expo SDK 55 and 56) takes the status bar off it on Android even when the
  // app is drawn under the bar: the chat went up short of the keyboard by as much, its field behind it.
  it('counts from the top of an app drawn under the status bar on Android', () => {
    setOS('android')
    expect(top({ inWindow: 34, inApp: 88 })).toBe(88)
    // An app that starts further down than its window: right already.
    expect(top({ inWindow: 120, inApp: 88 })).toBe(120)
  })

  it('is what React Native says elsewhere', () => {
    setOS('ios')
    expect(top({ inWindow: 34, inApp: 88 })).toBe(34)
  })
})
