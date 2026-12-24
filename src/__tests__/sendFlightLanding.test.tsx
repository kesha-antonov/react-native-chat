import React, { useContext } from 'react'
import { Platform, Text, View } from 'react-native'
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native'
import { useSharedValue } from 'react-native-reanimated'

import { RecordButton } from '../components/RecordButton'
import {
  RoundFlightTarget,
  VoiceFlightTarget,
  expectSendFlight,
  landSendFlight,
  onSendFlightTarget,
  resetSendFlights,
} from '../components/sendFlight'
import { SendFlightList, SendFlightListContext } from '../components/sendFlightTarget'
import { useRoundAnimation } from '../components/VideoNoteCapture/useRoundAnimation'
import { useSendFlightReveal as useVoiceReveal } from '../components/WaveformPlayer/useSendFlightReveal'
import { MessagesContainer } from '../MessagesContainer'
import { useSendFlightReveal as useRoundReveal } from '../MessageVideo/useSendFlightReveal'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'

type HostView = React.ComponentRef<typeof View>
type OnMeasured = (x: number, y: number, width: number, height: number) => void

/**
 * A list 100 from the window's top and 600 tall with 4900 of content, 75 short of its end: the
 * message just sent is still below the composer, on its way up.
 */
const LIST_TOP = 100
const END = 4300
const LEFT_TO_SCROLL = 75
/** What the list still has to scroll when the circle lands. */
const LEFT_AT_LANDING = 10

const createShared = async (value: number) => (await renderHook(() => useSharedValue(value))).result.current

const createList = async (scroll: number): Promise<SendFlightList> => ({
  getScroller: () => ({
    measureInWindow: (onMeasured: OnMeasured) => onMeasured(0, LIST_TOP, 400, 600),
  } as unknown as HostView),
  offset: await createShared(scroll),
  getEnd: () => END,
})

/** A square view in the list, `top` from the top of its content. The web measures it from what is on screen. */
const createRowView = (list: SendFlightList, frame: { left: number, top: number, size: number }) => ({
  measureLayout: (_relativeTo: unknown, onMeasured: OnMeasured) =>
    onMeasured(frame.left, frame.top - (Platform.OS === 'web' ? list.offset.get() : 0), frame.size, frame.size),
  measureInWindow: (onMeasured: OnMeasured) =>
    onMeasured(frame.left, LIST_TOP + frame.top - list.offset.get(), frame.size, frame.size),
} as unknown as HostView)

beforeEach(() => resetSendFlights())
afterEach(() => jest.restoreAllMocks())

describe('the landing spot a sent message gives', () => {
  const landVoice = async (frame: { left: number, top: number, size: number }, list: SendFlightList, isInList = true) => {
    const onTarget = jest.fn<void, [VoiceFlightTarget]>()
    onSendFlightTarget('voice', onTarget)
    expectSendFlight('voice')
    const { result } = await renderHook(
      () => useVoiceReveal({ appearOnMount: true, flightColor: '#fff', flightIconColor: '#000' }),
      { wrapper: ({ children }) => <SendFlightListContext.Provider value={isInList ? list : null}>{children}</SendFlightListContext.Provider> }
    )
    const playRef = result.current.playRef as React.RefObject<HostView>
    playRef.current = createRowView(list, frame)
    result.current.onPlayLayout()
    return onTarget
  }

  it('is where the play button rests once the list is at its end', async () => {
    const list = await createList(END - LEFT_TO_SCROLL)
    const onTarget = await landVoice({ left: 20, top: 4700, size: 44 }, list)
    await waitFor(() => expect(onTarget).toHaveBeenCalled())
    expect(onTarget.mock.calls[0]![0]).toMatchObject({
      x: 20 + 22,
      y: LIST_TOP + 4700 + 22 - END,
      list: { offset: list.offset, end: END },
    })
  })

  it('is there on the web, too', async () => {
    jest.replaceProperty(Platform, 'OS', 'web')
    const onTarget = await landVoice({ left: 20, top: 4700, size: 44 }, await createList(END - LEFT_TO_SCROLL))
    await waitFor(() => expect(onTarget).toHaveBeenCalled())
    expect(onTarget.mock.calls[0]![0].y).toBe(LIST_TOP + 4700 + 22 - END)
  })

  it('is taken once the list has made room for the row', async () => {
    const list = await createList(END)
    const frame = { left: 20, top: 4700, size: 44 }
    const onTarget = await landVoice(frame, list)
    // A conversation shorter than the list moves up by what the row turned out to be taller.
    frame.top = 4680
    await waitFor(() => expect(onTarget).toHaveBeenCalled())
    expect(onTarget.mock.calls[0]![0].y).toBe(LIST_TOP + 4680 + 22 - END)
  })

  it('is where the button is outside a list', async () => {
    const onTarget = await landVoice({ left: 20, top: 4700, size: 44 }, await createList(END), false)
    await waitFor(() => expect(onTarget).toHaveBeenCalled())
    expect(onTarget.mock.calls[0]![0]).toMatchObject({ x: 42, y: LIST_TOP + 4722 - END })
    expect(onTarget.mock.calls[0]![0].list).toBeUndefined()
  })

  it('is where a round note rests, too', async () => {
    const list = await createList(END - LEFT_TO_SCROLL)
    const onTarget = jest.fn<void, [RoundFlightTarget]>()
    onSendFlightTarget('round', onTarget)
    expectSendFlight('round')
    const noteRef = { current: createRowView(list, { left: 180, top: 4680, size: 200 }) }
    const { result } = await renderHook(() => useRoundReveal(true, noteRef), {
      wrapper: ({ children }) => <SendFlightListContext.Provider value={list}>{children}</SendFlightListContext.Provider>,
    })
    result.current.onNoteLayout()
    await waitFor(() => expect(onTarget).toHaveBeenCalled())
    expect(onTarget.mock.calls[0]![0]).toEqual({
      x: 180,
      y: LIST_TOP + 4680 - END,
      size: 200,
      list: { offset: list.offset, end: END },
    })
  })

  it('comes from the message list', async () => {
    let list: SendFlightList | null = null
    const Probe = () => {
      list = useContext(SendFlightListContext)
      return <Text>probe</Text>
    }
    const forwardRef = React.createRef<never>() as unknown as React.RefObject<{ getState: () => unknown }>
    await render(
      <MessagesContainer
        messages={[DEFAULT_TEST_MESSAGE]}
        user={{ _id: 1 }}
        forwardRef={forwardRef as never}
        renderMessage={() => <Probe />}
      />
    )
    forwardRef.current.getState = () => ({ contentLength: 4900, scrollLength: 600 })
    expect(list!.getEnd()).toBe(END)
    // Shorter than the list: it has nowhere to scroll.
    forwardRef.current.getState = () => ({ contentLength: 400, scrollLength: 600 })
    expect(list!.getEnd()).toBe(0)
  })
})

describe('the flight of a sent take', () => {
  const BUTTON = { x: 340, y: 780, size: 36 }

  beforeEach(() => {
    const nativeMethods = jest.requireActual('@react-native/jest-preset/jest/MockNativeMethods').default
    nativeMethods.measureInWindow.mockImplementation((onMeasured: OnMeasured) =>
      onMeasured(BUTTON.x, BUTTON.y, BUTTON.size, BUTTON.size))
  })

  const translateOf = (style: unknown) => {
    const transform = ([style].flat(3) as { transform?: Record<string, number>[] }[])
      .find(part => part?.transform)!.transform!
    return Object.assign({}, ...transform) as { translateX: number, translateY: number }
  }

  it.each([
    ['still on its way', END - LEFT_AT_LANDING, LEFT_AT_LANDING],
    ['at its end', END, 0],
  ])('ends on the play button of a list %s', async (_name, scroll, isLower) => {
    const offset = await createShared(scroll)
    const callbacks = { onStart: jest.fn(), onFinish: jest.fn(), onLock: jest.fn(), onSend: jest.fn(), onTap: jest.fn() }
    const { rerender } = await render(<RecordButton mode='voice' phase='locked' {...callbacks} />)
    await fireEvent.press(screen.getByLabelText('send voice message'))
    await rerender(<RecordButton mode='voice' phase='idle' {...callbacks} />)
    await act(async () => {
      landSendFlight('voice', { x: 42, y: 522, radius: 22, color: '#fff', list: { offset, end: END } })
    })
    expect(translateOf(screen.getByTestId('record-circle').props.style)).toMatchObject({
      translateX: 42 - (BUTTON.x + 18),
      translateY: 522 - (BUTTON.y + 18) + isLower,
    })
  })

  it.each([
    ['still on its way', END - LEFT_AT_LANDING, LEFT_AT_LANDING],
    ['at its end', END, 0],
  ])('ends on the round note of a list %s', async (_name, scroll, isLower) => {
    const offset = await createShared(scroll)
    const roundRef = { current: { measureInWindow: (onMeasured: OnMeasured) => onMeasured(50, 200, 300, 300) } as unknown as HostView }
    const area = { width: 400, height: 700 }
    const { result, rerender } = await renderHook(
      ({ isClosing }: { isClosing: boolean }) =>
        useRoundAnimation({ isClosing, isSlideOut: false, isOpen: false, area, isFlight: isClosing, roundRef, roundSize: 300 }),
      { initialProps: { isClosing: false } }
    )
    expectSendFlight('round')
    await rerender({ isClosing: true })
    await act(async () => {
      landSendFlight('round', { x: 180, y: 480, size: 200, list: { offset, end: END } })
    })
    expect(translateOf(result.current.roundStyle)).toMatchObject({
      translateX: 280 - 200,
      translateY: 580 - 350 + isLower,
    })
  })
})
