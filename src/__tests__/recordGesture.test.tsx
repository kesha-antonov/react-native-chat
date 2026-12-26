import React from 'react'
import { act, fireEvent, screen } from '@testing-library/react-native'
import { createGestureController, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { ChatContext } from '../ChatContext'
import { RecordButton } from '../components/RecordButton'
import { defaultLabels } from '../i18n'
import { render } from './renderWithGestureRoot'

type RecordButtonProps = React.ComponentProps<typeof RecordButton>

const mount = async (props?: Partial<RecordButtonProps>) => {
  const callbacks = {
    onTap: jest.fn(),
    onStart: jest.fn(),
    onFinish: jest.fn(),
    onLock: jest.fn(),
    onSend: jest.fn(),
  }
  await render(<RecordButton mode='voice' phase='idle' {...callbacks} {...props} />)
  return callbacks
}

const wait = (ms: number) => act(async () => {
  await new Promise<void>(resolve => setTimeout(resolve, ms))
})

it('names the video button with the chat\'s recording label', async () => {
  const context = {
    getLocale: () => 'fr',
    getColorScheme: () => null,
    actionSheet: () => ({ showActionSheetWithOptions: () => {} }),
    getLabels: () => ({ ...defaultLabels, holdToRecordVideoOnly: 'Maintenir pour filmer' }),
  }
  await render(
    <ChatContext.Provider value={context}>
      <RecordButton mode='video' phase='idle' onTap={jest.fn()} onStart={jest.fn()} onFinish={jest.fn()} onLock={jest.fn()} onSend={jest.fn()} />
    </ChatContext.Provider>
  )
  expect(screen.getByRole('button', { name: 'Maintenir pour filmer' })).toBeTruthy()
})

describe('a tap on the record button', () => {
  /** What the recognizer reports: the finger went down and lifted in time for a tap. */
  const recognizeTap = async () => {
    const recognizer = createGestureController('record-tap')
    await act(async () => {
      recognizer.begin()
      recognizer.activate()
      recognizer.end()
    })
  }

  /** React Native's own events for the finger, with the hardware's times in ms. */
  const touch = (name: 'touchStart' | 'touchEnd' | 'touchCancel', timestamp: number) =>
    fireEvent(screen.getByLabelText('Hold to record audio.'), name, { nativeEvent: { timestamp } })

  it('switches the mode as soon as the finger lifts', async () => {
    const { onTap } = await mount()
    await touch('touchStart', 5000)
    await recognizeTap()
    await touch('touchEnd', 5080)
    expect(onTap).toHaveBeenCalledTimes(1)

    await wait(100)
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  it.each(['touchEnd', 'touchCancel'] as const)('is not a hold that reached a busy app all at once (%s)', async end => {
    const { onTap } = await mount()
    await recognizeTap()
    await touch('touchStart', 5000)
    await touch(end, 5600)
    await wait(100)
    expect(onTap).not.toHaveBeenCalled()
  })

  it('is not a hold whose touch events came first', async () => {
    const { onTap } = await mount()
    await touch('touchStart', 5000)
    await touch('touchEnd', 5600)
    await recognizeTap()
    await wait(100)
    expect(onTap).not.toHaveBeenCalled()
  })

  it('counts after a hold', async () => {
    const { onTap } = await mount()
    await touch('touchStart', 5000)
    await touch('touchEnd', 7000)

    await recognizeTap()
    await touch('touchStart', 8000)
    await touch('touchEnd', 8080)
    expect(onTap).toHaveBeenCalledTimes(1)
  })

  it('switches the mode where no touch events come, as with a mouse', async () => {
    const { onTap } = await mount()
    await recognizeTap()
    await wait(100)
    expect(onTap).toHaveBeenCalledTimes(1)
  })
})

describe('holding the record button', () => {
  /** gesture-handler's own touch events, which its test tools do not send. */
  const TOUCHES_DOWN = 1
  const TOUCHES_MOVE = 2
  const at = (id: number, x: number, y: number) => ({ id, x, y, absoluteX: x, absoluteY: y })
  const sendTouches = (eventType: number, touches: ReturnType<typeof at>[], changed = touches) => {
    const gesture = getByGestureTestId('record-hold') as unknown as {
      handlerTag: number
      detectorCallbacks: { jsEventHandler: (event: object) => void }
    }
    gesture.detectorCallbacks.jsEventHandler({
      handlerTag: gesture.handlerTag,
      eventType,
      numberOfTouches: touches.length,
      changedTouches: changed,
      allTouches: touches,
    })
  }

  const hold = async () => {
    const recognizer = createGestureController('record-hold')
    await act(async () => {
      sendTouches(TOUCHES_DOWN, [at(0, 300, 700)])
      recognizer.begin()
      recognizer.activate()
    })
    return {
      move: (x: number, y: number) => act(async () => {
        sendTouches(TOUCHES_MOVE, [at(0, 300 + x, 700 + y)])
      }),
      lift: () => act(async () => {
        recognizer.end()
      }),
      interrupt: () => act(async () => {
        recognizer.cancel()
      }),
    }
  }

  it('records until the finger lifts', async () => {
    const { onStart, onFinish, onTap } = await mount()
    const press = await hold()
    expect(onStart).toHaveBeenCalledTimes(1)
    expect(onFinish).not.toHaveBeenCalled()

    await press.lift()
    expect(onFinish.mock.calls).toEqual([[false]])
    expect(onTap).not.toHaveBeenCalled()
  })

  it('cancels once the finger has slid all the way', async () => {
    const { onFinish } = await mount()
    const press = await hold()
    await press.move(-20, 0)
    expect(onFinish).not.toHaveBeenCalled()

    await press.move(-1000, 0)
    await press.move(-1010, 0)
    await press.lift()
    expect(onFinish.mock.calls).toEqual([[true]])
  })

  it('tells how far the slide has gone', async () => {
    const onSlideProgress = jest.fn()
    await mount({ onSlideProgress })
    const press = await hold()
    await press.move(-20, 0)
    const progress = onSlideProgress.mock.lastCall?.[0]
    expect(progress).toBeGreaterThan(0.5)
    expect(progress).toBeLessThan(1)

    // Away from the text there is nothing to cancel.
    await press.move(40, 0)
    expect(onSlideProgress).toHaveBeenLastCalledWith(1)
  })

  it('locks once the finger has slid up', async () => {
    const { onFinish, onLock } = await mount()
    const press = await hold()
    await press.move(0, -300)
    expect(onLock).toHaveBeenCalledTimes(1)

    // The take goes on without the finger.
    await press.move(-1000, -300)
    await press.lift()
    expect(onLock).toHaveBeenCalledTimes(1)
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('keeps a take the system interrupts, locked', async () => {
    const { onFinish, onLock } = await mount()
    const press = await hold()
    await press.interrupt()
    expect(onLock).toHaveBeenCalledTimes(1)
    expect(onFinish).not.toHaveBeenCalled()
  })

  it('follows the finger that started the take, not a second one', async () => {
    const { onFinish, onLock } = await mount()
    const press = await hold()
    await act(async () => {
      sendTouches(TOUCHES_DOWN, [at(0, 300, 700), at(1, 20, 200)], [at(1, 20, 200)])
      sendTouches(TOUCHES_MOVE, [at(0, 300, 700), at(1, 20, 100)], [at(1, 20, 100)])
    })
    expect(onLock).not.toHaveBeenCalled()
    expect(onFinish).not.toHaveBeenCalled()

    await press.lift()
    expect(onFinish.mock.calls).toEqual([[false]])
  })
})
