import { ChatThemeTextStyle } from './Theme'

/** A text style's typeface to spread into a style, or nothing when the theme leaves it to the system. */
export const fontFamilyOf = ({ fontFamily }: ChatThemeTextStyle) => fontFamily ? { fontFamily } : null
