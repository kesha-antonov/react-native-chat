import React, { useState } from 'react'
import { Text } from 'react-native'
import { act, fireEvent, render } from '@testing-library/react-native'
import { Chat } from '../Chat'
import { AnimatedList } from '../MessagesContainer'
import { IMessage } from '../Models'
import { waitForRows } from './waitForRows'

const ME = { _id: 1 }
const FIRST: IMessage = { _id: 'first', text: 'First', createdAt: new Date(2026, 0, 1), user: { _id: 2 } }

interface Options {
  /** The list goes to its newest message by itself. */
  isFollowing?: boolean
  listProps?: React.ComponentProps<typeof Chat>['listProps']
}

/** A chat whose app shows a sent message `delay` ms after it was sent: at once, or never without one. */
async function renderChat (delay?: number, { isFollowing = false, listProps }: Options = {}) {
  const scrolls: { at: number, count: number }[] = []
  let sentAt = 0
  let count = 1
  // The list hands its ref a new handle now and then, so the scroll is watched on the ref.
  let list: AnimatedList | null = null
  const listRef = {
    get current () {
      return list && {
        ...list,
        getState: () => ({ ...list?.getState(), isFollowingEnd: isFollowing }),
        scrollToEnd: async () => {
          scrolls.push({ at: Date.now() - sentAt, count })
        },
      } as unknown as AnimatedList
    },
    set current (next) {
      list = next
    },
  }
  function App () {
    const [messages, setMessages] = useState([FIRST])
    count = messages.length
    return (
      <Chat
        messages={messages}
        user={ME}
        messagesContainerRef={listRef as React.RefObject<AnimatedList>}
        listProps={listProps}
        renderSend={({ onSend }) => <Text onPress={() => onSend?.({ text: 'Hello' }, true)}>Go</Text>}
        onSend={sent => {
          sentAt = Date.now()
          const add = () => setMessages(previous => [...sent, ...previous])
          if (delay === 0)
            add()
          else if (delay)
            setTimeout(add, delay)
        }}
      />
    )
  }
  const screen = await render(<App />)
  await fireEvent(screen.getByTestId('GC_WRAPPER'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  })
  await waitForRows()
  await fireEvent.press(screen.getByText('Go'))
  // In steps: what is set during an `act` is rendered at its end.
  const wait = async (ms: number) => {
    for (const until = Date.now() + ms; Date.now() < until;)
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 20))
      })
  }
  return { ...screen, scrolls, wait }
}

describe('the scroll to a sent message', () => {
  it('starts as soon as the app shows it', async () => {
    const { scrolls, wait } = await renderChat(0)
    await wait(400)
    expect(scrolls).toEqual([{ at: expect.any(Number), count: 2 }])
    expect(scrolls[0].at).toBeLessThan(100)
  })

  // A scroll under way when its message arrived stopped and started over: the list corrects its
  // offset for the new row, which ends the platform's animation.
  it('waits for an app that shows it a moment later', async () => {
    const { scrolls, wait } = await renderChat(80)
    await wait(400)
    expect(scrolls).toEqual([{ at: expect.any(Number), count: 2 }])
  })

  it('does not wait for long', async () => {
    const { scrolls, wait } = await renderChat()
    await wait(400)
    expect(scrolls).toEqual([{ at: expect.any(Number), count: 1 }])
    expect(scrolls[0].at).toBeLessThan(300)
  })

  // Two scrolls to one place: ours took over from the list's own, which makes up its mind about rows
  // that come meanwhile. With the next message the rows stepped back before they went on.
  it('is left to a list that follows its newest message', async () => {
    const { scrolls, wait } = await renderChat(0, { isFollowing: true })
    await wait(400)
    expect(scrolls).toEqual([])
  })

  it('is not left to one the app has told what to follow', async () => {
    const { scrolls, wait } = await renderChat(0, {
      isFollowing: true,
      listProps: { maintainScrollAtEnd: { on: { layout: true } } },
    })
    await wait(400)
    expect(scrolls).toEqual([{ at: expect.any(Number), count: 2 }])
  })

  it('is called off when the chat closes', async () => {
    const { scrolls, unmount } = await renderChat()
    await unmount()
    await new Promise(resolve => setTimeout(resolve, 400))
    expect(scrolls).toEqual([])
  })
})
