import React from 'react'
import { Platform, StyleSheet } from 'react-native'
import { render } from '@testing-library/react-native'

import { Composer } from '../Composer'
import { defaultLightTheme } from '../Theme'

// Android 15 and newer give a field's hint the line height of the app's language. An Arabic one is
// taller than the room the paddings leave, and its top was cut off.
describe('the room for the placeholder', () => {
  const paddings = async (os: 'android' | 'ios', text: string, style?: object) => {
    jest.replaceProperty(Platform, 'OS', os)
    const { getByTestId } = await render(<Composer text={text} textInputProps={{ placeholder: 'hint', style }} />)
    const flat = StyleSheet.flatten(getByTestId('hint').props.style)
    return [flat.paddingTop, flat.paddingBottom]
  }

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('is the whole field on Android while it is empty', async () => {
    expect(await paddings('android', '')).toEqual([0, 0])
  })

  it('is given back to the paddings once there is text', async () => {
    const [top, bottom] = await paddings('android', 'a')
    expect(top).toBeGreaterThan(0)
    expect(bottom).toBe(top)
  })

  // In half points a line and its paddings came out a pixel over the least height, so the first letter
  // made the composer taller and moved the messages.
  it('leaves a field with one line at its least height', async () => {
    const [top, bottom] = await paddings('android', 'a')
    const { lineHeight = 21 } = defaultLightTheme.typography.composer
    expect(lineHeight + top + bottom).toBeLessThan(defaultLightTheme.composer.minHeight)
  })

  it('is left alone on iOS', async () => {
    expect(await paddings('ios', '')).toEqual(await paddings('ios', 'a'))
  })

  it('leaves the app its own paddings', async () => {
    expect(await paddings('android', '', { paddingTop: 7, paddingBottom: 9 })).toEqual([7, 9])
  })
})
