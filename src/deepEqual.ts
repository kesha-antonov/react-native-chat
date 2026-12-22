/**
 * Whether two values hold the same data: primitives (NaN equals NaN), dates by time, arrays
 * and plain objects by their contents, anything else (functions, class instances) by reference.
 *
 * Messages arrive from a server, so the comparison must hold up against hostile data: past
 * `MAX_DEPTH` levels, or on a cycle, it answers "different" instead of recursing on, so a
 * message nested thousands of levels deep costs a re-render, never a stack overflow.
 */
const MAX_DEPTH = 64

const isPlainObject = (value: object) => {
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

// Cycles are looked for from this level down: one always gets there, a message seldom does, and
// a server snapshot compares every message, so the usual one costs no bookkeeping.
const TRACK_DEPTH = 4

function equal (a: unknown, b: unknown, depth: number, seen: Set<object> | undefined): boolean {
  if (a === b)
    return true
  if (typeof a === 'number' && typeof b === 'number')
    return a !== a && b !== b
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object')
    return false
  if (depth > MAX_DEPTH || seen?.has(a))
    return false

  if (a instanceof Date || b instanceof Date)
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()

  const isArrayA = Array.isArray(a)
  if (isArrayA !== Array.isArray(b))
    return false

  if (!isArrayA && !(isPlainObject(a) && isPlainObject(b)))
    return false

  const tracked = seen ?? (depth >= TRACK_DEPTH ? new Set<object>() : undefined)
  tracked?.add(a)
  const result = isArrayA
    ? equalArrays(a as unknown[], b as unknown[], depth + 1, tracked)
    : equalObjects(a as Record<string, unknown>, b as Record<string, unknown>, depth + 1, tracked)
  tracked?.delete(a)
  return result
}

function equalArrays (a: unknown[], b: unknown[], depth: number, seen: Set<object> | undefined) {
  if (a.length !== b.length)
    return false
  for (let i = 0; i < a.length; i++)
    if (!equal(a[i], b[i], depth, seen))
      return false
  return true
}

function equalObjects (a: Record<string, unknown>, b: Record<string, unknown>, depth: number, seen: Set<object> | undefined) {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length)
    return false
  for (const key of keys)
    // A value of `undefined` may stand for a missing key, whose name the other side then lacks.
    if (!equal(a[key], b[key], depth, seen) || (b[key] === undefined && !Object.prototype.hasOwnProperty.call(b, key)))
      return false
  return true
}

export const deepEqual = (a: unknown, b: unknown): boolean => equal(a, b, 0, undefined)
