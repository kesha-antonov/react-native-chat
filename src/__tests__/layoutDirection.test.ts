import { Platform, StyleSheet } from 'react-native'

import { createThemedStyles } from '../MessagesContainer/styles'
import { defaultLightTheme } from '../Theme'

afterEach(() => {
  jest.restoreAllMocks()
})

// #83: React Native Web drops `direction` from a style sheet and logs an error for each.
it('says which way a glyph is drawn the way each platform takes it', () => {
  expect(StyleSheet.flatten(createThemedStyles(defaultLightTheme).scrollChevron)).toMatchObject({ direction: 'ltr' })

  jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
  const onWeb = StyleSheet.flatten(createThemedStyles(defaultLightTheme).scrollChevron)
  expect(onWeb).toMatchObject({ writingDirection: 'ltr' })
  expect(onWeb).not.toHaveProperty('direction')
})
