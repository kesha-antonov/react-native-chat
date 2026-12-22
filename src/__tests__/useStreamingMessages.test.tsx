import { act, renderHook } from '@testing-library/react-native'

import { useStreamingMessages } from '../hooks/useStreamingMessages'

const BOT = { _id: 2, name: 'Bot' }

const textOf = (messages: { _id: string | number, text: string }[], id: string | number) =>
  messages.find(message => message._id === id)?.text

describe('useStreamingMessages', () => {
  it('keeps the tokens still buffered when the next stream starts', async () => {
    const { result } = await renderHook(() => useStreamingMessages())

    await act(async () => {
      const first = result.current.startStream({ _id: 'a', user: BOT })
      first.push('Hello')
      result.current.startStream({ _id: 'b', user: BOT })
    })

    expect(textOf(result.current.messages, 'a')).toBe('Hello')
    expect(textOf(result.current.messages, 'b')).toBe('')
  })

  it('drops a late token of a stopped stream instead of adding it to the next reply', async () => {
    const { result } = await renderHook(() => useStreamingMessages())

    await act(async () => {
      const first = result.current.startStream({ _id: 'a', user: BOT })
      first.push('one')
      result.current.stop()
      const second = result.current.startStream({ _id: 'b', user: BOT })
      first.push(' late')
      second.push('two')
      second.done()
    })

    expect(textOf(result.current.messages, 'a')).toBe('one')
    expect(textOf(result.current.messages, 'b')).toBe('two')
  })

  it('leaves the next stream running when the previous one is finished late', async () => {
    const { result } = await renderHook(() => useStreamingMessages())

    await act(async () => {
      const first = result.current.startStream({ _id: 'a', user: BOT })
      result.current.startStream({ _id: 'b', user: BOT })
      first.done()
    })

    expect(result.current.isStreaming).toBe(true)
  })
})
