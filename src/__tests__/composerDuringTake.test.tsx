import React, { useEffect } from 'react'
import { Keyboard, StyleSheet, Text, View } from 'react-native'
import { act, fireEvent, renderHook, screen } from '@testing-library/react-native'

import { ChatOverlayProvider, ChatOverlaySlot, useChatOverlay } from '../components/ChatOverlay'
import { ComposerPanelsContext, createComposerPanelsStore } from '../components/composerPanels'
import { KeyboardLift, KeyboardLiftContext } from '../components/keyboardLift'
import { useRoundLayout } from '../components/VideoNoteCapture/useRoundLayout'
import { VoiceMessageInputProps, VoiceRecordingState } from '../components/VoiceMessageInput'
import { render } from './renderWithGestureRoot'

// Stands in for the recorder, with a button for each thing that can happen to a take.
jest.mock('../components/VoiceMessageInput', () => {
  const { createElement } = jest.requireActual('react')
  const { Pressable, View } = jest.requireActual('react-native')
  const idle: VoiceRecordingState = { active: false, locked: false, elapsed: 0, cancelArmed: false, levels: [], preview: null }
  const states: Record<string, VoiceRecordingState> = {
    hold: { ...idle, active: true },
    lock: { ...idle, active: true, locked: true },
    pause: { ...idle, preview: { uri: 'file:///take.m4a', durationMs: 2000, levels: [], isTrimmable: false } },
    send: idle,
  }
  return {
    isVoiceRecordingAvailable: true,
    RecordedVoicePreview: () => null,
    VoiceMessageInput: ({ onStateChange, onExit }: VoiceMessageInputProps) =>
      createElement(View, null, Object.keys(states).map(step => createElement(Pressable, {
        key: step,
        accessibilityLabel: step,
        onPress: () => {
          if (step === 'send')
            onExit?.('send')
          onStateChange?.(states[step])
        },
      }))),
  }
})

// eslint-disable-next-line import/first
import { InputToolbar } from '..'

const PLACEHOLDER = 'Type a message...'
const press = (label: string) => fireEvent.press(screen.getByLabelText(label))
const field = () => screen.getByLabelText(PLACEHOLDER, { includeHiddenElements: true })

describe('the composer while a take records', () => {
  it('keeps the field, and with it the focus and the keyboard', async () => {
    const life = { mounts: 0, unmounts: 0 }
    const Field = () => {
      useEffect(() => {
        life.mounts++
        return () => {
          life.unmounts++
        }
      }, [])
      return <View />
    }
    const renderComposer = () => <Field />
    await render(<InputToolbar text='' renderComposer={renderComposer} />)

    for (const step of ['hold', 'lock', 'pause', 'send'])
      await press(step)

    expect(life).toEqual({ mounts: 1, unmounts: 0 })
  })

  // On iOS React Native applies `pointerEvents='none'` as `userInteractionEnabled = NO`, and UIKit
  // ends the focus of a text input inside such a view: the keyboard closed as the take started.
  it('never switches off the views around the field', async () => {
    await render(<InputToolbar text='' />)
    await press('hold')
    for (let node = field().parent; node; node = node.parent) {
      expect(node.props.pointerEvents).not.toBe('none')
      expect(StyleSheet.flatten(node.props.style)?.pointerEvents).not.toBe('none')
    }
  })

  it('takes the field out of reach until the take ends', async () => {
    await render(<InputToolbar text='' />)
    await press('hold')
    expect(screen.queryByLabelText(PLACEHOLDER)).toBeNull()

    // The emoji button under the bar ignores a touch.
    await fireEvent.press(screen.getByLabelText('Emoji', { includeHiddenElements: true }))
    await press('send')
    expect(screen.getByLabelText(PLACEHOLDER)).toBeTruthy()
    expect(screen.getByLabelText('Emoji')).toBeTruthy()
  })

  it('shows none of the field under the bar, and all of it after the take', async () => {
    const toolbar = () => <InputToolbar text='' onPressActionButton={() => {}} />
    const { rerender } = await render(toolbar())
    /** The styles follow the shared values on the next render under Reanimated's mock. */
    const opacities = async () => {
      await rerender(toolbar())
      return [field(), ...['Emoji', 'Attach'].map(label => screen.getByLabelText(label, { includeHiddenElements: true }))].map(part => {
        let opacity = 1
        for (let node: typeof part | null = part; node; node = node.parent)
          opacity *= Number(StyleSheet.flatten(node.props.style)?.opacity ?? 1)
        return opacity
      })
    }
    expect(await opacities()).toEqual([1, 1, 1])

    await press('hold')
    expect(await opacities()).toEqual([0, 0, 0])

    await press('send')
    expect(await opacities()).toEqual([1, 1, 1])
  })

  it.each([
    ['the recording bar', 'lock', 'Cancel recording'],
    ['a paused take', 'pause', 'Delete recording'],
  ])('lays %s over the field, which sets the height', async (_, step, inside) => {
    await render(<InputToolbar text='' />)
    await press(step)

    // Up from the bar's button to the last view that does not hold the field as well.
    let bar = screen.getByLabelText(inside)
    const holdsField = (node: typeof bar): boolean => {
      for (let up: typeof bar | null = field(); up; up = up.parent)
        if (up === node)
          return true
      return false
    }
    while (bar.parent && !holdsField(bar.parent))
      bar = bar.parent

    expect(StyleSheet.flatten(bar.props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 })
  })

  it('leaves the emoji keyboard open', async () => {
    await render(<InputToolbar text='' />)
    await press('Emoji')
    await press('hold')
    await press('send')
    expect(screen.getByLabelText('Keyboard')).toBeTruthy()
  })
})

describe('the round camera over the message list', () => {
  it('ends at the top of the composer, wherever the keyboard has lifted it', async () => {
    const lift = { lift: { value: 300 } } as unknown as KeyboardLift
    const Camera = () => {
      const setOverlay = useChatOverlay()
      useEffect(() => {
        setOverlay?.(<Text>camera</Text>)
      }, [setOverlay])
      return null
    }
    await render(
      <KeyboardLiftContext.Provider value={lift}>
        <ChatOverlayProvider>
          <ChatOverlaySlot />
          <Camera />
        </ChatOverlayProvider>
      </KeyboardLiftContext.Provider>
    )

    const slot = screen.getByText('camera').parent
    expect(StyleSheet.flatten(slot?.props.style)).toMatchObject({ position: 'absolute', top: 0, bottom: 300 })
  })

  describe('when it is laid out', () => {
    const layOut = async (height: number) => {
      const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {})
      const closePanel = jest.fn()
      const panels = createComposerPanelsStore()
      panels.setCloser(closePanel)
      const { result } = await renderHook(() => useRoundLayout(), {
        wrapper: ({ children }: { children: React.ReactNode }) => (
          <ComposerPanelsContext.Provider value={panels}>{children}</ComposerPanelsContext.Provider>
        ),
      })
      await act(async () => {
        result.current.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height } } } as never)
      })
      return { roundSize: result.current.roundSize, dismiss, closePanel }
    }

    it('fits the circle over an open keyboard', async () => {
      const { roundSize, dismiss, closePanel } = await layOut(364)
      expect(roundSize).toBe(268)
      expect(dismiss).not.toHaveBeenCalled()
      expect(closePanel).not.toHaveBeenCalled()
    })

    it('closes a keyboard that leaves no room for the circle, as in landscape', async () => {
      const { dismiss, closePanel } = await layOut(100)
      expect(dismiss).toHaveBeenCalledTimes(1)
      expect(closePanel).toHaveBeenCalledTimes(1)
    })
  })
})
