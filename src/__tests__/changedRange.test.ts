import { deepEqual } from '../deepEqual'
import { createDayStartFinder } from '../MessagesContainer/dayStarts'
import { MessageRowStore } from '../MessagesContainer/rowStore'
import { IMessage } from '../Models'
import { createMessagesSanitizer, sanitizeMessages } from '../sanitizeMessage'
import { isSameDay, isSameGroup } from '../utils'

// The same sequence on every run.
const createRandom = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}

const HOUR = 3600000

/** Random edits of the kind apps make, some of them to the array the last call was given. */
function createChat (seed: number, isMessy: boolean) {
  const random = createRandom(seed)
  const pick = (count: number) => Math.floor(random() * count)
  let nextId = 0
  const create = (): IMessage => ({
    _id: isMessy && random() < 0.05 ? pick(nextId + 1) : nextId++,
    text: isMessy && random() < 0.05 ? 7 as unknown as string : `text ${nextId}`,
    createdAt: 1.79e12 - pick(60) * 5 * HOUR,
    user: { _id: pick(3) },
    ...(isMessy && random() < 0.05 ? { rowKey: `row${pick(4)}` } : undefined),
  })
  let messages = Array.from({ length: 12 }, create)
  const edits: (() => void)[] = [
    () => messages.unshift(create()),
    () => messages.push(create(), create(), create()),
    () => messages.splice(pick(messages.length + 1), 0, create()),
    () => messages.splice(pick(messages.length), 1 + pick(3)),
    () => {
      const at = pick(messages.length)
      if (messages[at])
        messages[at] = { ...messages[at], text: 'edited', createdAt: 1.79e12 - pick(60) * 5 * HOUR }
    },
    () => messages.splice(pick(messages.length), 0, ...messages.splice(pick(messages.length), 1)),
    () => {
      messages = messages.map(message => ({ ...message, user: { ...message.user } }))
    },
    () => messages.reverse(),
  ]
  return {
    random,
    next: () => {
      if (random() < 0.5)
        messages = messages.slice()
      for (let i = 0; i <= pick(3); i++)
        edits[pick(edits.length)]()
      return messages.slice()
    },
  }
}

const SEEDS = Array.from({ length: 10 }, (_, i) => i + 1)

it.each([true, false])('finds the same day starts as from scratch (inverted: %s)', isInverted => {
  for (const seed of SEEDS) {
    const chat = createChat(seed, false)
    const find = createDayStartFinder()
    for (let step = 0; step < 60; step++) {
      const messages = chat.next()
      expect(find(messages, isInverted)).toEqual(createDayStartFinder()(messages, isInverted))
    }
  }
})

it.each([true, false])('gives every row what a new store would (inverted: %s)', isInverted => {
  for (const seed of SEEDS) {
    // Ids repeat here too: the store is on its own if it is handed such a list.
    const chat = createChat(seed, seed % 2 === 0)
    jest.spyOn(console, 'log').mockImplementation(() => {})
    const store = new MessageRowStore()
    const rows = new Map<string, unknown>()
    const subscribed = new Set<string>()
    for (let step = 0; step < 60; step++) {
      const messages = chat.next()
      store.sync(messages, isInverted)
      store.flush()
      const fresh = new MessageRowStore()
      fresh.sync(messages, isInverted)
      for (const message of messages) {
        const id = message.rowKey ?? String(message._id)
        const actual = store.get(id)!
        const expected = fresh.get(id)!
        expect(deepEqual(actual.message, expected.message)).toBe(true)
        for (const side of ['previousMessage', 'nextMessage'] as const) {
          expect(actual[side]._id != null).toBe(expected[side]._id != null)
          expect(isSameDay(actual.message, actual[side])).toBe(isSameDay(expected.message, expected[side]))
          expect(isSameGroup(actual.message, actual[side])).toBe(isSameGroup(expected.message, expected[side]))
        }
        // A row on screen was told of its new entry, or still has the one it drew.
        const shown = rows.has(id) ? rows.get(id) : actual
        expect(shown).toBe(actual)
        if (!subscribed.has(id) && chat.random() < 0.5) {
          subscribed.add(id)
          store.subscribe(id, () => rows.set(id, store.get(id)))
        }
        if (subscribed.has(id))
          rows.set(id, actual)
      }
      const ids = new Set(messages.map(message => message.rowKey ?? String(message._id)))
      const removed = [...rows.keys()].filter(id => !ids.has(id))
      for (const id of [...rows.keys()])
        if (!ids.has(id))
          rows.delete(id)
      expect(removed.map(id => store.get(id)).filter(Boolean)).toEqual([])
    }
  }
})

it('cleans the messages as from scratch', () => {
  jest.spyOn(console, 'log').mockImplementation(() => {})
  for (const seed of SEEDS)
    for (const isMessy of [true, false]) {
      const chat = createChat(seed, isMessy)
      const sanitize = createMessagesSanitizer()
      for (let step = 0; step < 60; step++) {
        const messages = chat.next()
        const expected = sanitizeMessages(messages)
        const actual = sanitize(messages)
        expect(actual).toEqual(expected)
        expect(actual === messages).toBe(expected === messages)
      }
    }
})

describe('messages already checked', () => {
  /** Counts how often a message is checked: only the check reads its `waveform`. */
  const createCounted = (id: number, onCheck: () => void, extra?: object) => Object.defineProperty(
    { _id: id, text: `text ${id}`, createdAt: 1.79e12 - id, user: { _id: 2 }, ...extra } as IMessage,
    'waveform',
    { get: () => {
      onCheck()
    }, enumerable: false }
  )

  it.each([
    ['one has a row key', { rowKey: 'draft' }],
    ['one is malformed', { text: 7 }],
  ])('are not checked again by an update when %s', (_, odd) => {
    let checks = 0
    const count = () => {
      checks++
    }
    const messages = Array.from({ length: 50 }, (_, i) => createCounted(i, count, i === 20 ? odd : undefined))
    const sanitize = createMessagesSanitizer<IMessage>()
    const first = sanitize(messages)
    expect(first.map(message => typeof message.text)).toEqual(messages.map(() => 'string'))
    expect(checks).toBeGreaterThanOrEqual(messages.length)

    checks = 0
    const next = [createCounted(100, count), ...messages]
    const result = sanitize(next)
    expect(result).toEqual(sanitizeMessages(next))
    expect(typeof result[21].text).toBe('string')

    checks = 0
    sanitize([createCounted(101, count), ...next])
    // The new one, and the malformed one, which is cleaned each time.
    expect(checks).toBeLessThan(5)
  })
})
