import { PixelRatio, Platform } from 'react-native'

import { settleRowSize } from '../MessagesContainer/settleRowSize'

const useDensity = (density: number) => {
  jest.spyOn(PixelRatio, 'get').mockReturnValue(density)
  jest.spyOn(PixelRatio, 'roundToNearestPixel').mockImplementation(size => Math.round(size * density) / density)
}

/** Legend List's own rules: sizes kept in eighths, and a change within a pixel of the kept one ignored. */
const countChanges = (heights: number[], density: number, isSettled: boolean) => {
  const sizes = new Map<string, number>()
  let changes = 0
  for (const height of heights) {
    const previous = sizes.get('row')
    if (previous !== undefined && Math.abs(height - previous) <= 1 / density + 0.01)
      continue
    const size = Math.round(height * 8) / 8
    sizes.set('row', size)
    if (previous === undefined)
      continue
    changes += 1
    if (isSettled)
      settleRowSize(sizes, { itemKey: 'row', previous, size })
  }
  return changes
}

afterEach(() => {
  jest.restoreAllMocks()
})

// #91: on a screen of density 2.5 a chat trembled for as long as it was open.
describe('a row whose height goes back and forth by a pixel', () => {
  it('trembles in the list by itself', () => {
    const heights = Array.from({ length: 20 }, (_, i) => (117 + i % 2) / 2.5)
    expect(countChanges(heights, 2.5, false)).toBe(19)
  })

  it.each([2, 2.5, 2.625, 2.75, 3, 3.5])('settles after one change at density %s', density => {
    useDensity(density)
    for (let pixels = 50; pixels < 400; pixels++) {
      const heights = Array.from({ length: 20 }, (_, i) => (pixels + i % 2) / density)
      expect(countChanges(heights, density, true)).toBeLessThanOrEqual(1)
    }
  })
})

it('leaves a row that really changed as the list measured it', () => {
  useDensity(2.5)
  const sizes = new Map([['row', 60.75]])
  settleRowSize(sizes, { itemKey: 'row', previous: 46.75, size: 60.75 })
  expect(sizes.get('row')).toBe(60.75)
})

it('leaves the web list alone', () => {
  useDensity(2.5)
  jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
  const sizes = new Map([['row', 47.25]])
  settleRowSize(sizes, { itemKey: 'row', previous: 46.75, size: 47.25 })
  expect(sizes.get('row')).toBe(47.25)
})
