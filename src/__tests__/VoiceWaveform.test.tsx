import React from 'react'
import { I18nManager, StyleSheet } from 'react-native'
import { act } from '@testing-library/react-native'
import { State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'

import { VoiceWaveform } from '../components/WaveformPlayer/VoiceWaveform'
import { render } from './renderWithGestureRoot'

const WAVEFORM = [0, 8, 16, 31, 16, 8, 0, 4]
const WIDTH = 150

type Node = { props: Record<string, any>, children: (Node | string)[] | null }

const allNodes = (node: Node | Node[] | string | null): Node[] => {
  if (!node || typeof node === 'string')
    return []
  if (Array.isArray(node))
    return node.flatMap(allNodes)
  return [node, ...(node.children ?? []).flatMap(allNodes)]
}

const layout = async (utils: { toJSON: () => unknown }) => {
  const target = allNodes(utils.toJSON() as Node).find(node => node.props.onLayout)!
  await act(async () => {
    target.props.onLayout({ nativeEvent: { layout: { width: WIDTH, height: 30 } } })
  })
}

// The widths of the views that clip the played bars.
const playedWidths = (utils: { toJSON: () => unknown }) =>
  allNodes(utils.toJSON() as Node)
    .map(node => StyleSheet.flatten(node.props.style) ?? {})
    .filter(style => style.overflow === 'hidden' && style.position === 'absolute')
    .map(style => style.width)

const tap = async (x: number) => {
  await act(async () => {
    fireGestureHandler(getByGestureTestId('voice-waveform-seek'), [
      { state: State.BEGAN, x },
      { state: State.ACTIVE, x },
      { state: State.END, x },
    ])
  })
}

describe('VoiceWaveform', () => {
  it('clips the played bars at the progress', async () => {
    const utils = await render(<VoiceWaveform waveform={WAVEFORM} color='#ccc' playedColor='#06c' progress={0.5} />)
    await layout(utils)
    expect(playedWidths(utils)).toEqual([WIDTH / 2])

    await utils.rerender(<VoiceWaveform waveform={WAVEFORM} color='#ccc' playedColor='#06c' progress={7} />)
    expect(playedWidths(utils)).toEqual([WIDTH])
  })

  it('draws nothing as played without a played color or any progress', async () => {
    const utils = await render(<VoiceWaveform waveform={WAVEFORM} color='#ccc' progress={0.5} />)
    await layout(utils)
    expect(playedWidths(utils)).toEqual([])

    await utils.rerender(<VoiceWaveform waveform={WAVEFORM} color='#ccc' playedColor='#06c' progress={Number.NaN} />)
    expect(playedWidths(utils)).toEqual([])
  })

  it('is plain and not adjustable without onSeek', async () => {
    const { queryByRole } = await render(<VoiceWaveform waveform={WAVEFORM} color='#ccc' />)
    expect(queryByRole('adjustable')).toBeNull()
  })

  it('a tap seeks to where it landed', async () => {
    const onSeek = jest.fn()
    const utils = await render(<VoiceWaveform waveform={WAVEFORM} color='#ccc' onSeek={onSeek} />)

    // Not measured yet: there is nothing to seek against.
    await tap(30)
    expect(onSeek).not.toHaveBeenCalled()

    await layout(utils)
    await tap(30)
    expect(onSeek).toHaveBeenLastCalledWith(0.2)
    await tap(400)
    expect(onSeek).toHaveBeenLastCalledWith(1)
  })

  it('mirrors the tap in a right-to-left layout', async () => {
    jest.replaceProperty(I18nManager, 'isRTL', true)
    const onSeek = jest.fn()
    const utils = await render(<VoiceWaveform waveform={WAVEFORM} color='#ccc' onSeek={onSeek} />)
    await layout(utils)

    await tap(30)
    expect(onSeek).toHaveBeenLastCalledWith(0.8)
  })

  it('a screen reader steps it by 5%, within 0..1', async () => {
    const onSeek = jest.fn()
    const { getByRole, rerender } = await render(<VoiceWaveform color='#ccc' progress={0.5} onSeek={onSeek} />)
    const slider = getByRole('adjustable')
    expect(slider.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 })

    await act(async () => {
      slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } })
    })
    expect(onSeek).toHaveBeenLastCalledWith(0.55)

    await rerender(<VoiceWaveform color='#ccc' progress={0.02} onSeek={onSeek} />)
    await act(async () => {
      getByRole('adjustable').props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } })
    })
    expect(onSeek).toHaveBeenLastCalledWith(0)
  })
})
