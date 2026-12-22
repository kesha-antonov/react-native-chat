import { StyleSheet } from 'react-native'

const styles = StyleSheet.create({
  // The size is for web: a `<video>` stretched by its insets alone keeps the recording's own size,
  // which left part of a round note's circle black.
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
})

/** Fills the parent with a video. */
export const videoFill = styles.fill
