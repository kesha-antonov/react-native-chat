import React, { useCallback } from 'react'
import {
  Platform,
  StyleSheet,
  TextInputProps,
  View,
} from 'react-native'
import { TextInput } from 'react-native-gesture-handler'
import { fontFamilyOf } from './fontFamily'
import { useColorScheme } from './hooks/useColorScheme'
import { useIsMirrored } from './hooks/useIsMirrored'
import { useIsRTL } from './hooks/useIsRTL'
import { useLabels } from './hooks/useLabels'
import { useTheme, useThemedStyles } from './hooks/useTheme'
import { IMessage } from './Models'
import { ChatTheme } from './Theme'

export interface ComposerProps {
  composerHeight?: number
  text?: string
  textInputProps?: Partial<TextInputProps>
  /**
   * Whether the field accepts multiple lines.
   *
   * `true` (default) keeps the return key inserting a newline - send with the
   * send button. `false` turns the return key into Send, which is what a
   * single-line composer should do. Previously the field was always multiline
   * with no submit handler, so the return key could never send at all.
   */
  isMultiline?: boolean
  /** Allow sending an empty message (media-only sends). */
  isTextOptional?: boolean
  onSend?(
    messages: Partial<IMessage> | Partial<IMessage>[],
    shouldResetInputToolbar: boolean,
  ): void
}

// The input text is 18, from `theme.typography.composer`. The vertical
// padding is derived from the island height (see createStyles) so a single line of text is
// vertically centered in it.
const DEFAULT_LINE_HEIGHT = 21

export function Composer ({
  text = '',
  textInputProps,
  isMultiline = true,
  isTextOptional = false,
  onSend,
}: ComposerProps): React.ReactElement {
  const colorScheme = useColorScheme()
  const theme = useTheme()
  const labels = useLabels()
  const styles = useThemedStyles(createStyles)
  const isDark = colorScheme === 'dark'
  const isRTL = useIsRTL()
  const isMirrored = useIsMirrored()

  const maxHeight = theme.composer.maxHeight
  const placeholder = textInputProps?.placeholder ?? labels.placeholder

  // A single line fills the bar height so its text sits centered (symmetric
  // padding); it grows from there up to maxHeight.
  const ONE_LINE = theme.composer.minHeight

  // Single-line mode: the return key sends, mirroring the send button exactly.
  const handleSubmitEditing = useCallback(() => {
    const trimmedText = text.trim()

    if (onSend && (trimmedText.length || isTextOptional))
      onSend({ text: trimmedText } as Partial<IMessage>, true)
  }, [text, onSend, isTextOptional])

  return (
    <View style={styles.field}>
      <TextInput
        testID={placeholder}
        accessible
        accessibilityLabel={placeholder}
        placeholderTextColor={textInputProps?.placeholderTextColor ?? theme.colors.placeholder}
        selectionColor={theme.colors.inputCursor}
        cursorColor={theme.colors.inputCursor}
        value={text}
        enablesReturnKeyAutomatically
        underlineColorAndroid='transparent'
        keyboardAppearance={isDark ? 'dark' : 'default'}
        multiline={isMultiline}
        // A browser gives a multiline field two lines unless told otherwise; it grows by `stylesWeb`.
        {...(Platform.OS === 'web' ? { rows: textInputProps?.numberOfLines ?? 1 } : null)}
        placeholder={placeholder}
        {...(isMultiline
          ? null
          : {
            returnKeyType: 'send' as const,
            onSubmitEditing: handleSubmitEditing,
            // Keep the keyboard up after sending, the way a chat should behave.
            submitBehavior: 'submit' as const,
            // The same for react-native-web, which does not know `submitBehavior`.
            blurOnSubmit: false,
          })}
        {...textInputProps}
        style={[
          styles.textInput,
          stylesWeb.textInput,
          { minHeight: ONE_LINE, maxHeight },
          Platform.OS === 'android' && !text && styles.emptyInput,
          // Otherwise an empty RTL-locale field has nothing to auto-detect
          // direction from: the caret and placeholder would default to LTR.
          isRTL && { writingDirection: 'rtl' },
          // A field in an app that is right-to-left itself starts there without being told.
          isRTL && isMirrored && { textAlign: 'right' },
          textInputProps?.style,
        ]}
      />
    </View>
  )
}

const createStyles = (theme: ChatTheme) => {
  // Center a single line vertically: split the leftover space (bar height minus
  // one line of text) into equal top/bottom padding.
  const lineHeight = theme.typography.composer.lineHeight ?? DEFAULT_LINE_HEIGHT
  const spare = (theme.composer.minHeight - lineHeight) / 2
  // Android rounds a line and each padding up to whole pixels: with half points a line came out a pixel
  // over the least height, which an empty field has. The text is centered there anyway.
  const paddingVertical = Math.max(4, Platform.OS === 'android' ? Math.ceil(spare) - 1 : spare)

  return StyleSheet.create({
    // Transparent slot: the rounded pill is provided by the InputToolbar field
    // group so the inset emoji/attachment buttons share the pill surface.
    field: {
      flex: 1,
      justifyContent: 'center',
      minHeight: theme.composer.minHeight,
    },
    textInput: {
      fontSize: theme.typography.composer.fontSize,
      lineHeight,
      fontWeight: theme.typography.composer.fontWeight,
      ...fontFamilyOf(theme.typography.composer),
      paddingTop: paddingVertical,
      paddingBottom: paddingVertical,
      paddingHorizontal: 0,
      color: theme.colors.inputText,
      // Android adds font padding above the text and re-measures on the first glyph, so the text
      // dropped a little once you started typing; without it the placeholder and the text share a line.
      includeFontPadding: false,
      textAlignVertical: 'center',
    },
    // From Android 15 on the hint is as tall as a line of the app's language (Arabic, Hindi), more than
    // the paddings leave, and was cut off. It is centered in the field's least height either way.
    emptyInput: {
      paddingTop: 0,
      paddingBottom: 0,
    },
  })
}

const stylesWeb = StyleSheet.create({
  textInput: {
    /* @ts-expect-error - web-specific styles */
    outlineStyle: 'none',
    // As tall as its text, up to `maxHeight`, as the native fields are.
    ...(Platform.OS === 'web' && { fieldSizing: 'content' }),
  },
})
