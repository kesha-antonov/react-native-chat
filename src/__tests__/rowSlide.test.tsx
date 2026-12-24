import React from 'react'
import { fireEvent, render } from '@testing-library/react-native'

import { Chat } from '..'
import * as motion from '../motion'

// Lets a test say which Reanimated is installed.
jest.mock('../motion', () => ({ ...jest.requireActual('../motion'), canRowsSlide: jest.fn() }))

const { canRowsSlide } = jest.requireActual<typeof motion>('../motion')
const user = { _id: 1 }
const message = { _id: 'a', text: 'First', createdAt: new Date(2026, 0, 1), user }

describe('rows that slide to their new place', () => {
  // Reanimated before 4.7 loses the move of a row whose transition is taken off right after it, as the
  // list does for a scroll: the row stayed where it was, over its neighbours (Expo SDK 57 and older).
  it('needs Reanimated 4.7', () => {
    for (const version of ['4.7.0', '4.7.1', '4.10.0', '5.0.0'])
      expect([version, canRowsSlide(version)]).toEqual([version, true])
    for (const version of ['3.19.0', '4.2.1', '4.5.5', '4.6.0', undefined])
      expect([version, canRowsSlide(version)]).toEqual([version, false])
  })

  it.each([true, false])('gives the message list a transition only where rows can slide (%s)', async canSlide => {
    jest.mocked(motion.canRowsSlide).mockReturnValue(canSlide)
    const { container, getByTestId } = await render(<Chat messages={[message]} onSend={() => {}} user={user} />)
    await fireEvent(getByTestId('GC_WRAPPER'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } })
    const [list] = container.queryAll(node => 'itemLayoutAnimation' in node.props)
    expect(!!list.props.itemLayoutAnimation).toBe(canSlide)
  })
})
