import React from 'react'
import { act, render, renderHook } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'

import { Day, IMessage } from '..'
import { useMessageNavigation } from '../Chat/useMessageNavigation'
import { useResolvedReactions } from '../Chat/useResolvedReactions'
import { createMediaPlaybackController } from '../components/mediaPlayback'
import { deepEqual } from '../deepEqual'
import { Message } from '../Message'
import { useScrollGatedOpacity } from '../MessagesContainer/components/DayAnimated/useScrollGatedOpacity'
import { MessageRowStore } from '../MessagesContainer/rowStore'
import { useMessageRows } from '../MessagesContainer/useMessageRows'
import { usePageDownUnread } from '../MessagesContainer/usePageDownUnread'
import { sanitizeMessages } from '../sanitizeMessage'
import { render as renderWithGestureRoot } from './renderWithGestureRoot'

const ALICE = { _id: 2, name: 'Alice' }
const message = (id: number, extra: Partial<IMessage> = {}): IMessage => ({
  _id: id,
  text: `message ${id}`,
  createdAt: new Date(2026, 11, 20, 12, id).getTime(),
  user: ALICE,
  ...extra,
})

const shared = <T, >(initial: T) => {
  let value = initial
  return {
    get value () {
      return value 
    },
    set value (next: T) {
      value = next 
    },
    get: () => value,
    set: (next: T) => {
      value = next 
    },
    modify: () => {},
  } as any
}

afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

describe('row store', () => {
  it('takes a frozen message without a user, and leaves the app\'s object alone', () => {
    const frozen = Object.freeze({ _id: 1, text: 'Joined', createdAt: 0, system: true }) as unknown as IMessage
    const store = new MessageRowStore()
    store.sync([frozen], true)
    expect(store.get('1')?.message.user).toEqual({ _id: 0 })
    expect(frozen.user).toBeUndefined()

    // Its row stays as it was while nothing changes.
    const entry = store.get('1')
    store.sync([frozen], true)
    expect(store.get('1')).toBe(entry)
  })

  it('does not work out the days of an untouched history again when one message changes', () => {
    const messages = Array.from({ length: 500 }, (_, i) => message(500 - i))
    const store = new MessageRowStore()
    store.sync(messages, true)
    const getFullYear = jest.spyOn(Date.prototype, 'getFullYear')
    store.sync([{ ...messages[0], text: 'token' }, ...messages.slice(1)], true)
    expect(getFullYear.mock.calls.length).toBeLessThan(10)
    expect(store.get('500')?.message.text).toBe('token')
  })
})

it('opens at the first unread message when its id comes as a string', async () => {
  const messages = Array.from({ length: 30 }, (_, i) => message(30 - i))
  const sharedValues = { scrolledY: shared(0), daysPositions: shared({}), listHeight: shared(0), floatingRenderedDate: shared(undefined), floatingDayOpacity: shared(0) }
  const { result } = await renderHook(() => useMessageRows({ messages, firstUnreadMessageId: '26' } as any, sharedValues))
  expect(result.current.initialScroll).toEqual({ initialScrollIndex: { index: 25, viewPosition: 0 } })
})

it('takes a deleted message off the unread badge', async () => {
  const options = (messages: IMessage[]) => ({
    messages,
    isInverted: true,
    userId: 1,
    isScrollToBottomEnabled: true,
    isScrollToBottomBadgeEnabled: true,
    isScrollToBottomVisible: true,
    distanceFromNewestSV: shared(500),
    isShownByScroll: shared(false),
    isScrollToBottomShown: shared(true),
    listState,
    pageDownReturn: null,
  })
  const listState = () => ({ isFollowingEnd: false, isNearEnd: false }) as any
  const history = [message(2), message(1)]
  const { result, rerender } = await renderHook((props: IMessage[]) => usePageDownUnread(options(props)), { initialProps: history })
  await rerender([message(4), message(3), ...history])
  expect(result.current.unreadCount).toBe(2)
  await rerender([message(3), ...history])
  expect(result.current.unreadCount).toBe(1)
})

it('offers no way back from a quote whose message is not loaded', async () => {
  const { result } = await renderHook(() => useMessageNavigation({
    messagesRef: React.useRef([message(1)]),
    messagesContainerRef: React.useRef(null) as any,
    mediaController: React.useState(createMediaPlaybackController)[0],
  }))
  await act(async () => result.current.jumpToQuotedMessage({ _id: 99 } as any, message(1)))
  expect(result.current.pageDownReturn.messageId).toBeNull()
})

describe('the way back from a quote', () => {
  const tapQuote = async (isAtEnd: boolean) => {
    const list = { scrollToKey: () => Promise.resolve(), getState: () => ({ isAtEnd }) }
    const { result } = await renderHook(() => useMessageNavigation({
      messagesRef: React.useRef([message(1), message(2)]),
      messagesContainerRef: React.useRef(list) as any,
      mediaController: React.useState(createMediaPlaybackController)[0],
    }))
    const { jumpToQuotedMessage } = result.current
    await act(async () => jumpToQuotedMessage(message(1) as any, message(2)))
    return result.current.pageDownReturn.messageId
  }

  it('is offered once the list has left the newest message', async () => {
    expect(await tapQuote(false)).toBe(2)
  })

  it('is not where the quoted message was in sight already', async () => {
    expect(await tapQuote(true)).toBeNull()
  })
})

it('shows a reactor as in their newest message', async () => {
  const newest = message(2, { user: { _id: 2, name: 'New' } })
  const oldest = message(1, { user: { _id: 2, name: 'Old' } })
  const reactions = { onReactionPress: () => {} }
  for (const isInverted of [true, false]) {
    const messages = isInverted ? [newest, oldest] : [oldest, newest]
    const { result } = await renderHook(() => useResolvedReactions({ reactions, messages, isInverted, user: { _id: 1 }, isGroupChat: true } as any))
    expect((result.current as any).getUser(2).name).toBe('New')
  }
})

it('hides the own avatar of a user with id 0', async () => {
  const user = { _id: 0, name: 'Me' }
  const { queryByText } = await renderWithGestureRoot(
    <Message user={user} position='right' isAvatarVisible currentMessage={message(1, { user })} />
  )
  expect(queryByText('M')).toBeNull()
})

describe('day label', () => {
  it('names the date of a message dated ahead', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 22, 12) })
    const tomorrow = await render(<Day createdAt={new Date(2026, 11, 23, 0, 1)} />)
    expect(tomorrow.getByText('23 December')).toBeTruthy()
    const later = await render(<Day createdAt={new Date(2026, 11, 30)} />)
    expect(later.getByText('30 December')).toBeTruthy()
  })

  it('stops saying "Today" at midnight', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 22, 23, 59) })
    const { getByText } = await render(<Day createdAt={new Date(2026, 11, 22, 12)} />)
    expect(getByText('Today')).toBeTruthy()
    await act(async () => {
      jest.advanceTimersByTime(61_000) 
    })
    expect(getByText('22 December')).toBeTruthy()
  })
})

it('keeps the floating date up when a new drag starts before it fades', async () => {
  jest.useFakeTimers()
  const isScrollActive = shared(false)
  const opacity = shared(0)
  const reactions: ((active: boolean, previous: boolean) => void)[] = []
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementationOnce(() => opacity).mockImplementation(shared)
  jest.spyOn(Reanimated, 'withTiming').mockImplementation(((value: number) => value) as any)
  jest.spyOn(Reanimated, 'useAnimatedReaction').mockImplementation(((_: unknown, react: any) => {
    reactions.push(react) 
  }) as any)
  await renderHook(() => useScrollGatedOpacity(isScrollActive))
  const setActive = (active: boolean) => {
    isScrollActive.value = active
    // The reaction runs on the UI runtime, whose clearTimeout knows nothing of the JS thread's timers.
    const clear = globalThis.clearTimeout
    globalThis.clearTimeout = () => {}
    reactions[0](active, !active)
    globalThis.clearTimeout = clear
  }

  setActive(true)
  setActive(false)
  setActive(true)
  jest.advanceTimersByTime(1500)
  expect(opacity.value).toBe(1)

  setActive(false)
  jest.advanceTimersByTime(1500)
  expect(opacity.value).toBe(0)
})

describe('deepEqual', () => {
  it('compares contents, and answers "different" on a cycle', () => {
    const make = () => ({ _id: 1, user: { _id: 2 }, createdAt: new Date(5), reactions: [{ emoji: 'x', userIds: [1, 2] }], n: NaN })
    expect(deepEqual(make(), make())).toBe(true)
    expect(deepEqual(make(), { ...make(), reactions: [{ emoji: 'x', userIds: [1, 3] }] })).toBe(false)
    expect(deepEqual({ a: undefined, b: 1 }, { b: 1, c: undefined })).toBe(false)
    const cycle = () => {
      const node: Record<string, unknown> = {}
      node.left = node
      node.right = node
      return node
    }
    expect(deepEqual(cycle(), cycle())).toBe(false)
  })
})

it('checks a well-formed message once, and a new one every time it is new', () => {
  const messages = [message(2), message(1)]
  expect(sanitizeMessages(messages)).toBe(messages)
  const next = [{ ...messages[0], text: 5 as unknown as string }, messages[1]]
  const clean = sanitizeMessages(next)
  expect(clean[0].text).toBe('5')
  expect(clean[1]).toBe(messages[1])
})
