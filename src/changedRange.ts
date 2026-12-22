/** What differs between two arrays: the items outside it are the same objects, in the same order. */
export interface ChangedRange {
  /** The first index that differs, in both arrays. */
  start: number
  /** One past the last index that differs, in the previous array. */
  previousEnd: number
  /** The same in the next array. */
  nextEnd: number
}

/**
 * An update of a chat touches a message or two: one sent, one streaming, a page loaded at the end.
 * Work that looks at every message starts from this instead, so that a long history costs an update
 * a comparison of references and little else.
 *
 * `previous` has to be the caller's own copy. An app may change its array in place and hand over a
 * copy of it, and compared with the app's array nothing would seem to have changed.
 */
export function changedRange<T> (previous: readonly T[], next: readonly T[]): ChangedRange {
  const shorter = Math.min(previous.length, next.length)
  let start = 0
  while (start < shorter && previous[start] === next[start])
    start++
  let previousEnd = previous.length
  let nextEnd = next.length
  while (previousEnd > start && nextEnd > start && previous[previousEnd - 1] === next[nextEnd - 1]) {
    previousEnd--
    nextEnd--
  }
  return { start, previousEnd, nextEnd }
}
