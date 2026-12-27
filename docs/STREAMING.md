# Streaming (AI) messages

`@kesha-antonov/react-native-chat` has first-class support for streamed assistant
replies - the kind of token-by-token output AI chat bots produce. This is the
piece plain chat UIs make you hand-roll.

## What the library gives you

- **`IMessage.streaming?: boolean`** - mark a message as still streaming. While
  true, its bubble shows a blinking caret ([`StreamingCursor`](../src/components/StreamingCursor.tsx)).
- **`useStreamingMessages(...)`** - a hook that owns the message list and batches
  token pushes with `requestAnimationFrame`, so a fast stream renders at most once
  per frame and only the streaming bubble re-renders. It also wires up
  `AbortController` so you can stop a generation.

The heavy lifting is the rAF batching: LLMs emit tokens far faster than 60fps, and
calling `setState` on every token janks the list. The hook coalesces them.

## Minimal usage

```tsx
import { Chat, IMessage, Send, SendProps, useStreamingMessages } from '@kesha-antonov/react-native-chat'

const USER = { _id: 1 }
const BOT = { _id: 2, name: 'Assistant' }

function Bot () {
  const { messages, append, startStream, isStreaming, stop } = useStreamingMessages<IMessage>()

  const onSend = useCallback((newMessages: IMessage[] = []) => {
    append(newMessages[0])                 // show the user's message
    const stream = startStream({ user: BOT }) // insert an empty streaming bubble

    runMyModel(newMessages[0].text, {
      signal: stream.signal,               // aborts when stop() is called
      onToken: token => stream.push(token), // batched, one render per frame
      onDone: () => stream.done(),          // clears the streaming flag
    })
  }, [append, startStream])

  // While a reply streams, the send button becomes a Stop button.
  const renderSend = useCallback(
    (sendProps: SendProps<IMessage>) =>
      isStreaming ? <MyStopButton onPress={stop} /> : <Send {...sendProps} />,
    [isStreaming, stop]
  )

  return <Chat messages={messages} onSend={onSend} user={USER} renderSend={renderSend} />
}
```

`startStream` returns a handle:

| Field | Purpose |
| --- | --- |
| `push(chunk)` | Append a token/chunk to the streaming message (rAF-batched). |
| `set(text)` | Replace the whole text (e.g. on a non-incremental update). |
| `done(patch?)` | Flush remaining text, clear `streaming`, optionally patch fields. |
| `signal` | `AbortSignal` to pass to your fetch/LLM call; `stop()` fires it. |

See a complete, runnable demo (with a Stop button and a mock token streamer) in
[`example/components/chat-examples/AIBotExample.tsx`](../example/components/chat-examples/AIBotExample.tsx).

## Wiring a real Claude stream

Call the model from **your backend**, never directly from the app - shipping an
Anthropic API key in a mobile bundle leaks it. The app talks to your endpoint;
your endpoint talks to Claude and forwards tokens.

### Backend (Node) - stream from Claude and forward chunks

Uses the official `@anthropic-ai/sdk`. Latest model id: `claude-opus-4-8`
(use `claude-sonnet-4-6` or `claude-haiku-4-5` for cheaper/faster bots).

```ts
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic() // reads ANTHROPIC_API_KEY from env

// e.g. an Express / Hono / Fastify handler that streams events
export async function chatHandler (req, res) {
  const { messages } = req.body // [{ role: 'user' | 'assistant', content }]

  // text/plain would make iOS hold back the first 512 bytes or so
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform' })

  const stream = client.messages.stream({
    model: 'claude-opus-4-8',
    max_tokens: 1024,
    messages,
  })

  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta')
      res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`) // forward the token to the app
  }
  res.end('data: {"done":true}\n\n') // tells the app the reply is complete
}
```

### App - read the response stream and push tokens

```tsx
import { fetch } from 'expo/fetch'

async function streamReply (body: object, signal: AbortSignal, onText: (text: string) => void) {
  const res = await fetch('https://your.api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body)
    throw new Error(`The server answered ${res.status}`)

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done)
      throw new Error('The connection closed before the reply was finished')

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? '' // an event can arrive in two pieces
    for (const line of lines) {
      if (!line.startsWith('data: '))
        continue
      const event = JSON.parse(line.slice(6))
      if (event.done)
        return
      onText(event.text)
    }
  }
}

const onSend = useCallback(async (newMessages: IMessage[] = []) => {
  append(newMessages[0])
  const stream = startStream({ user: BOT })
  let reply = ''

  try {
    await streamReply({ messages: toClaudeMessages(messages, newMessages[0]) }, stream.signal, text => {
      reply += text
      stream.push(text)
    })
    stream.done()
  } catch (e) {
    // After stop() the message is already finished, and this does nothing
    const reason = e instanceof Error ? e.message : 'Something went wrong'
    stream.done({ text: reply ? `${reply}\n\n*${reason}*` : reason })
  }
}, [append, startStream, messages])
```

Notes:
- React Native's own `fetch` has no `res.body` and delivers the reply in one piece.
  `expo/fetch` can stream it. Without Expo, use `XMLHttpRequest` and read
  `responseText` in `onprogress`.
- A dropped connection can look like a normal end of the response, so the app waits
  for the `done` event before it treats a reply as complete.
- Keep your conversation as Claude-shaped `{ role, content }` messages on the
  backend; the chat UI's `IMessage[]` is a separate, UI-facing shape - map between
  them where you call your endpoint.
- For thinking models you can leave Claude's adaptive thinking on; surface only the
  final text deltas to `push()`.
