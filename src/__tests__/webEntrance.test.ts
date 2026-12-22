import { Platform } from 'react-native'
import { Keyframe } from 'react-native-reanimated'

import { entrance } from '../motion'

const { OS } = Platform
afterEach(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: OS })
})

it('leaves out keyframe entrances on web, which pin the element they brought in', () => {
  const keyframe = new Keyframe({ 0: { opacity: 0 }, 100: { opacity: 1 } })
  expect(entrance(keyframe)).toBe(keyframe)
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' })
  expect(entrance(keyframe)).toBeUndefined()
})
