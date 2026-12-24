import { Platform, View } from 'react-native'

type OnMeasured = (x: number, y: number, width: number, height: number) => void

/**
 * Where a view is in the window. React Native before 0.86 (Expo SDK 55 and 56) takes the status bar's
 * height off it on Android, also when the app is drawn under the bar. Such an app starts at the
 * window's top, so there the place within the app is the right one, and it is the larger of the two.
 */
export function measureInWindow (node: React.ComponentRef<typeof View> | null, onMeasured: OnMeasured) {
  if (Platform.OS !== 'android') {
    node?.measureInWindow?.(onMeasured)
    return
  }
  node?.measure?.((_x, _y, _width, _height, _pageX, pageY) => {
    node.measureInWindow((x, y, width, height) => {
      onMeasured(x, Number.isFinite(pageY) ? Math.max(y, pageY) : y, width, height)
    })
  })
}
