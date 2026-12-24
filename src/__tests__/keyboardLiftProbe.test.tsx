import React from 'react'
import { StyleSheet } from 'react-native'
import { render } from '@testing-library/react-native'
import Animated, { SharedValue, useAnimatedRef } from 'react-native-reanimated'

import { Chat } from '..'
import * as keyboardLift from '../components/keyboardLift'

const useLift = keyboardLift.useKeyboardLift

// The lift sees by these views whether its changes get to the screen, and takes it that they do when
// it finds none.
describe('the views the keyboard lift looks at', () => {
  afterEach(() => jest.restoreAllMocks())

  it('are in the chat', async () => {
    let lift: keyboardLift.KeyboardLift | undefined
    jest.spyOn(keyboardLift, 'useKeyboardLift').mockImplementation(offset => {
      lift = useLift(offset)
      return lift
    })
    await render(<Chat messages={[]} onSend={() => {}} user={{ _id: 1 }} />)
    expect(lift!.composerRef.current).toBeTruthy()
    expect(lift!.probe.ref.current).toBeTruthy()
  })

  it('have the probe go where it is told, unseen', async () => {
    const place = { value: 3, get: () => 3 } as SharedValue<number>
    const Probe = () => <keyboardLift.KeyboardLiftProbe viewRef={useAnimatedRef<Animated.View>()} place={place} />
    const { toJSON } = await render(<Probe />)
    expect(StyleSheet.flatten(toJSON()!.props.style)).toEqual({ position: 'absolute', width: 0, height: 0, transform: [{ translateX: 3 }] })
  })
})
