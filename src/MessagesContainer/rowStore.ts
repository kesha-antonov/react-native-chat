import { createContext, useCallback, useContext, useSyncExternalStore } from 'react'
import { changedRange } from '../changedRange'
import { deepEqual } from '../deepEqual'
import { warning } from '../logging'
import { IMessage } from '../Models'
import { getMessageRowKey, isSameDay, isSameGroup } from '../utils'

/** What a row renders: its message, and the neighbours its grouping is decided against. */
export interface RowEntry<TMessage extends IMessage = IMessage> {
  message: TMessage
  previousMessage: TMessage
  nextMessage: TMessage
}

// Stable stand-in for the missing neighbour at either end of the list.
const EMPTY_MESSAGE = Object.freeze({}) as IMessage

/**
 * Everything about a neighbour that changes how a row draws: whether there is one (quick
 * replies hide once answered), whether they group (the tail, the avatar, the gap below) and
 * whether they share a day (the date separator). A neighbour's own text, status or reactions
 * do not matter to this row, so they never re-render it.
 */
const neighbourSignature = (message: IMessage, neighbour: IMessage | undefined) => {
  if (!neighbour)
    return 0
  return 1 +
    (neighbour._id != null ? 2 : 0) +
    (isSameGroup(message, neighbour) ? 4 : 0) +
    (isSameDay(message, neighbour) ? 8 : 0)
}

interface StoredEntry<TMessage extends IMessage> {
  message: TMessage
  // Built when a row first asks for it: most of a long history has no row.
  entry: RowEntry<TMessage> | undefined
  // The app's own objects this was last worked out from. All three the same means nothing to do.
  source: TMessage
  previousSource: TMessage | undefined
  nextSource: TMessage | undefined
}

/**
 * The messages, by id, for the rows to subscribe to one by one. A send, a status change, a
 * reaction or a streamed token re-renders the row it belongs to - plus a neighbour only when
 * its grouping actually changed - instead of every row the list has mounted.
 *
 * `sync` runs while the list renders, so rows mounting in that same render read the new
 * messages; `flush` notifies the rows already on screen once it has committed.
 */
export class MessageRowStore<TMessage extends IMessage = IMessage> {
  private entries = new Map<string, StoredEntry<TMessage>>()
  private listeners = new Map<string, Set<() => void>>()
  private changed = new Set<string>()
  private lastMessages: TMessage[] | undefined
  // The store's own copy of `lastMessages`, which the app may change in place.
  private lastItems: TMessage[] = []
  private lastIsInverted: boolean | undefined

  sync (messages: TMessage[], isInverted: boolean) {
    if (messages === this.lastMessages && isInverted === this.lastIsInverted)
      return
    const isSameDirection = isInverted === this.lastIsInverted
    const lastItems = this.lastItems
    this.lastMessages = messages
    this.lastItems = messages.slice()
    this.lastIsInverted = isInverted

    if (isSameDirection) {
      const { start, previousEnd, nextEnd } = changedRange(lastItems, messages)
      // The rows next to a changed one group against it.
      const seen = this.syncRange(messages, isInverted, Math.max(0, start - 1), Math.min(messages.length, nextEnd + 1))
      for (let i = start; i < previousEnd; i++) {
        const id = getMessageRowKey(lastItems[i])
        if (!seen.has(id))
          this.remove(id)
      }
      // Otherwise an id is used twice, and only the whole list says which message holds it.
      if (this.entries.size === messages.length)
        return
    }

    const seen = this.syncRange(messages, isInverted, 0, messages.length)
    if (seen.size !== this.entries.size)
      for (const id of this.entries.keys())
        if (!seen.has(id))
          this.remove(id)
  }

  private remove (id: string) {
    if (this.entries.delete(id))
      this.changed.add(id)
  }

  /** Takes in the messages from `from` up to `to`, and returns their ids. */
  private syncRange (messages: TMessage[], isInverted: boolean, from: number, to: number) {
    const seen = new Set<string>()
    for (let i = from; i < to; i++) {
      const source = messages[i]
      const previousSource = isInverted ? messages[i + 1] : messages[i - 1]
      const nextSource = isInverted ? messages[i - 1] : messages[i + 1]
      const id = getMessageRowKey(source)
      seen.add(id)
      const stored = this.entries.get(id)
      if (stored && stored.source === source && stored.previousSource === previousSource && stored.nextSource === nextSource)
        continue

      let message = source
      // Only the position and the field names: a message's text and media must not reach the
      // device log, which release builds keep.
      if (message._id == null)
        warning(`Chat: \`_id\` is missing for the message at index ${i}, fields:`, Object.keys(message).join(', '))
      if (!message.user) {
        if (!message.system)
          warning(`Chat: \`user\` is missing for message ${String(message._id)}`)
        // A copy: the app's object may be frozen (Immer, Redux Toolkit), and is not ours to change.
        message = { ...message, user: { _id: 0 } }
      }

      if (!stored) {
        this.entries.set(id, { message, entry: undefined, source, previousSource, nextSource })
        this.changed.add(id)
        continue
      }

      // Comparing is for a row on screen, which would render again for nothing. A store that
      // rebuilds every message object on each update (a server snapshot) still only re-renders
      // what changed, and is not compared where nothing shows it.
      const isUnchanged = stored.entry !== undefined && this.listeners.has(id) &&
        neighbourSignature(stored.message, stored.previousSource) === neighbourSignature(message, previousSource) &&
        neighbourSignature(stored.message, stored.nextSource) === neighbourSignature(message, nextSource) &&
        (stored.message === message || deepEqual(stored.message, message))
      stored.source = source
      stored.previousSource = previousSource
      stored.nextSource = nextSource
      if (isUnchanged)
        continue

      stored.message = message
      stored.entry = undefined
      this.changed.add(id)
    }
    return seen
  }

  flush () {
    if (this.changed.size === 0)
      return
    const ids = [...this.changed]
    this.changed.clear()
    for (const id of ids)
      this.listeners.get(id)?.forEach(listener => listener())
  }

  get (id: string): RowEntry<TMessage> | undefined {
    const stored = this.entries.get(id)
    if (!stored)
      return undefined
    if (!stored.entry)
      stored.entry = {
        message: stored.message,
        previousMessage: stored.previousSource ?? EMPTY_MESSAGE as TMessage,
        nextMessage: stored.nextSource ?? EMPTY_MESSAGE as TMessage,
      }
    return stored.entry
  }

  getMessageByKey (key: string): TMessage | undefined {
    return this.entries.get(key)?.message
  }

  subscribe (id: string, listener: () => void) {
    let set = this.listeners.get(id)
    if (!set) {
      set = new Set()
      this.listeners.set(id, set)
    }
    set.add(listener)
    return () => {
      set!.delete(listener)
      if (set!.size === 0)
        this.listeners.delete(id)
    }
  }
}

export const MessageRowStoreContext = createContext<MessageRowStore | null>(null)

/** The entry for one row, re-rendering it only when that entry changes. */
export function useRowEntry<TMessage extends IMessage> (id: string): RowEntry<TMessage> | undefined {
  const store = useContext(MessageRowStoreContext) as MessageRowStore<TMessage> | null
  const subscribe = useCallback((listener: () => void) => store ? store.subscribe(id, listener) : () => {}, [store, id])
  const getSnapshot = useCallback(() => store?.get(id), [store, id])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * `messages`, or `previous`, the caller's own copy of an earlier one, when it holds the same ids in the same order. The list is
 * then handed the same data when only a message's content changed, and does not touch its
 * cells at all - the store re-renders that one row.
 */
export function sameOrder<TMessage extends IMessage> (previous: TMessage[] | undefined, messages: TMessage[]) {
  if (!previous || previous.length !== messages.length)
    return messages
  for (let i = 0; i < messages.length; i++)
    if (previous[i] !== messages[i] && (previous[i]._id !== messages[i]._id || previous[i].rowKey !== messages[i].rowKey))
      return messages
  return previous
}
