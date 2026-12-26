import React from 'react'
import { Platform } from 'react-native'

import { Chat, MessagesContainer } from '..'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'
import { waitForRows } from './waitForRows'

// The real list: the stand-in of the other tests has a scroll view of its own.
jest.unmock('@legendapp/list/reanimated')

const mockKeyboardList = jest.fn<null, [object]>(() => null)
jest.mock('@legendapp/list/keyboard', () => ({ KeyboardAwareLegendList: (props: object) => mockKeyboardList(props) }))

interface Node { props: { scrollEventThrottle?: number }, children: Array<Node | string> | null }

const throttlesOf = (node: Node | string | null): number[] => !node || typeof node === 'string'
  ? []
  : [
    ...node.props.scrollEventThrottle === undefined ? [] : [node.props.scrollEventThrottle],
    ...(node.children ?? []).flatMap(throttlesOf),
  ]

afterEach(() => {
  jest.restoreAllMocks()
})

// 0 is every event on iOS and Android. React Native Web takes it for the first and the last only, and the
// list drew no rows until the scroll ended.
it('asks the web for scroll events all along a scroll', async () => {
  jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
  const { toJSON } = await render(<MessagesContainer messages={[DEFAULT_TEST_MESSAGE]} user={{ _id: 1 }} />)

  const throttles = throttlesOf(toJSON() as unknown as Node)
  expect(throttles).not.toHaveLength(0)
  expect(Math.min(...throttles)).toBeGreaterThan(0)
})

// `undefined` is enough to replace the scroll view of the keyboard-aware list.
it('leaves the keyboard-aware list its own scroll view', async () => {
  await render(<Chat messages={[DEFAULT_TEST_MESSAGE]} user={{ _id: 1 }} onSend={() => {}} />)
  await waitForRows()

  expect(mockKeyboardList).toHaveBeenCalled()
  expect(mockKeyboardList.mock.calls[0][0]).not.toHaveProperty('renderScrollComponent')
})
