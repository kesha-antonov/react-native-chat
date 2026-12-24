import React, { useRef } from 'react'
import { Platform } from 'react-native'
import { act, render } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'

import { KeyboardLift, KeyboardLiftContext } from '../components/keyboardLift'
import { ListFrame } from '../MessagesContainer/ListFrame'
import { FrameGeometry, useFrameGeometry } from '../MessagesContainer/useFrameGeometry'
import { useLiftScroll } from '../MessagesContainer/useLiftScroll'
import { useListLift } from '../MessagesContainer/useListLift'

const { useSharedValue } = Reanimated

const SPACE = 700
const HEADER = 100
const KEYBOARD = 294
const CONTENT = 5000

interface Reaction {
  prepare: () => unknown
  react: (value: unknown, previous: unknown) => void
  previous?: { value: unknown }
}

/** A list in its frame, with Reanimated's reactions run as on a device: when what they read has changed. */
async function setup () {
  jest.replaceProperty(Platform, 'OS', 'ios')
  jest.spyOn(Reanimated, 'useDerivedValue').mockImplementation(updater =>
    ({
      get: updater,
      get value () {
        return updater()
      },
    }) as never)
  const reactions: Reaction[] = []
  jest.spyOn(Reanimated, 'useAnimatedReaction').mockImplementation(((prepare: Reaction['prepare'], react: Reaction['react']) => {
    const reaction = useRef<Reaction>(null)
    if (reaction.current)
      Object.assign(reaction.current, { prepare, react })
    else
      reactions.push(reaction.current = { prepare, react })
  }) as never)

  const holder: { list?: ReturnType<typeof useList>, scrollTo?: number } = {}
  // The list has the last of a frame's scrolls, and is heard of after all else in that frame.
  const scroll = (offset: number) => {
    holder.scrollTo = offset
  }
  const useList = () => {
    const values = {
      composerLift: useSharedValue(0),
      liftTarget: useSharedValue(0),
      isMoving: useSharedValue(false),
      isDragged: useSharedValue(false),
      available: useSharedValue(0),
      frameHeight: useSharedValue(0),
      offset: useSharedValue(0),
      listHeight: useSharedValue(0),
      contentHeight: useSharedValue(0),
      needed: useSharedValue(Infinity),
      isScrollAdjusting: useSharedValue(false),
    }
    const { composerLift, liftTarget, isMoving, isDragged, available, frameHeight, needed, offset } = values
    const keyboardLift = { lift: composerLift, target: liftTarget, room: composerLift, isMoving, isDragged } as unknown as KeyboardLift
    const listLift = useListLift({ keyboardLift, needed, available, frameHeight, scrollOffset: offset, isTopAligned: false })
    const geometry: FrameGeometry = useFrameGeometry({ available, frameHeight, raise: listLift.raise })
    return { ...values, keyboardLift, listLift, geometry }
  }
  // Rendered after the frame: its reactions run after the frame's, as those of the container do.
  function LiftScroll ({ list }: { list: ReturnType<typeof useList> }) {
    const { offset, contentHeight, listHeight, listLift, isMoving, isDragged } = list
    useLiftScroll({ scroll, scrollOffset: offset, contentHeight, listHeight, lift: listLift.lift, room: listLift.room, isMoving, isDragged })
    return null
  }
  function Harness () {
    const list = useList()
    holder.list = list
    return (
      <KeyboardLiftContext.Provider value={list.keyboardLift}>
        <ListFrame
          geometry={list.geometry}
          scroll={scroll}
          scrollOffset={list.offset}
          listHeight={list.listHeight}
          contentHeight={list.contentHeight}
          listLift={list.listLift}
          needed={list.needed}
          isEmpty={false}
          isTopAligned={false}
          isScrollAdjusting={list.isScrollAdjusting}
        >
          {null}
        </ListFrame>
        <LiftScroll list={list} />
      </KeyboardLiftContext.Provider>
    )
  }
  await render(<Harness />)
  const list = holder.list!

  const runReactions = () => {
    for (let round = 0; round < 20; round++) {
      let isQuiet = true
      for (const reaction of reactions) {
        const value = reaction.prepare()
        const { previous } = reaction
        if (previous && Object.is(previous.value, value))
          continue
        isQuiet = false
        reaction.previous = { value }
        reaction.react(value, previous ? previous.value : null)
      }
      if (!isQuiet)
        continue
      if (holder.scrollTo == null)
        return
      list.offset.set(holder.scrollTo)
      holder.scrollTo = undefined
    }
    throw new Error('The reactions set each other off')
  }
  const pass = (ms: number) => act(async () => {
    runReactions()
    for (let passed = 0; passed < ms; passed += 16) {
      jest.advanceTimersByTime(16)
      runReactions()
      // The list is laid out in its frame a frame after that has changed.
      list.listHeight.set(list.frameHeight.get() || list.available.get())
    }
  })
  /** The composer goes up or down, a step a frame, or at once as iOS has it with the keyboard. */
  const liftTo = (height: number, steps = 1) => {
    const from = list.composerLift.get()
    list.liftTarget.set(height)
    let step = 0
    const move = () => {
      step += 1
      list.composerLift.set(from + (height - from) * step / steps)
      if (step < steps)
        requestAnimationFrame(move)
    }
    requestAnimationFrame(move)
    return pass(16 * steps)
  }
  return { ...list, liftTo, pass }
}

describe('the frame of the list', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  // From a screen with a search field, say: the list is raised as a whole there, as its rows are not
  // measured yet. A header laid out late is taken off the frame's height while the chat opens.
  it('leaves no message out of reach in a chat that opens over the keyboard before it has its header', async () => {
    const { available, contentHeight, frameHeight, geometry, liftTo, needed, offset, pass } = await setup()
    available.set(SPACE)
    await liftTo(KEYBOARD)
    needed.set(CONTENT)
    contentHeight.set(CONTENT)
    offset.set(CONTENT - SPACE)
    await pass(100)
    available.set(SPACE - HEADER)
    await pass(1500)
    expect(frameHeight.get()).toBe(SPACE - HEADER)

    offset.set(0)
    await pass(1000)
    expect(geometry.top.get()).toBe(0)
  })

  // A short chat goes up with the composer as a whole, and its top with it, where there is nothing to see.
  it('leaves no message out of reach in a short chat that grows with the keyboard open', async () => {
    const { available, contentHeight, geometry, liftTo, needed, pass } = await setup()
    available.set(SPACE)
    needed.set(300)
    contentHeight.set(SPACE)
    await pass(1000)
    await liftTo(KEYBOARD)
    await pass(1000)
    expect(geometry.top.get()).toBe(-KEYBOARD)

    needed.set(500)
    await pass(1000)
    expect(geometry.top.get()).toBe(0)
  })

  // Its first row stays where it is while the panel closes, so that the list is not raised any less.
  it('has its height back once a panel has closed under a chat that is at the start of its history', async () => {
    const { available, contentHeight, frameHeight, geometry, liftTo, listLift, needed, offset, pass } = await setup()
    available.set(SPACE)
    await liftTo(KEYBOARD)
    needed.set(CONTENT)
    contentHeight.set(CONTENT)
    offset.set(CONTENT - SPACE)
    await pass(1000)
    // The frame gives up what is out of sight once the list gets to its top, and there is as much left to scroll.
    offset.set(0)
    await pass(1000)
    expect(frameHeight.get()).toBe(SPACE - KEYBOARD)
    offset.set(0)
    await pass(1000)

    await liftTo(0, 14)
    await pass(1000)
    expect(frameHeight.get()).toBe(SPACE)
    expect(geometry.top.get()).toBe(0)
    expect(listLift.raise.get()).toBe(0)
  })

  // Two scrolls in one frame, and one of them is lost: the rows would stay off by as much.
  it('lets a panel that sets out right after the header has changed scroll the list first', async () => {
    const { available, contentHeight, geometry, liftTo, needed, offset, pass } = await setup()
    available.set(SPACE)
    needed.set(CONTENT)
    contentHeight.set(CONTENT)
    await pass(1500)
    offset.set(20)
    await pass(1000)

    available.set(SPACE - HEADER)
    await pass(0)
    await liftTo(KEYBOARD, 14)
    await pass(1000)
    expect(geometry.top.get() - offset.get()).toBe(-20 - HEADER - KEYBOARD)
  })
})
