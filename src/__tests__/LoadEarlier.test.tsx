import React, { useLayoutEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { render } from '@testing-library/react-native'

import { LoadEarlierMessages, MessagesContainer } from '..'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render as renderWithGestureRoot } from './renderWithGestureRoot'

it('should render <LoadEarlierMessages /> and compare with snapshot', async () => {
  const { toJSON } = await render(<LoadEarlierMessages isAvailable isLoading={false} onPress={() => {}} />)

  expect(toJSON()).toMatchSnapshot()
})

// The list lays its header out with no height to share: a view told to fill it got none, and the
// button was drawn as a thin empty strip over the first row.
it('takes its own height at the top of the list', async () => {
  const { getByText } = await renderWithGestureRoot(
    <MessagesContainer
      messages={[DEFAULT_TEST_MESSAGE]}
      user={{ _id: 1 }}
      loadEarlierMessagesProps={{ isAvailable: true, isLoading: false, onPress: () => {} }}
    />
  )
  const flexes: unknown[] = []
  for (let view = getByText('Load earlier messages').parent; view && view.type !== 'RCTScrollView'; view = view.parent)
    flexes.push(StyleSheet.flatten(view.props.style)?.flex)
  expect(flexes.length).toBeGreaterThan(2)
  expect(flexes.filter(flex => flex !== undefined)).toEqual([])
})

type Node = { props: { style?: object }, children: Node[] | null }

/** The outermost view that centers what is in it: the header's row. */
const rowStyle = (node: Node): Record<string, unknown> => {
  const style = StyleSheet.flatten(node.props.style) as Record<string, unknown> | undefined
  return style?.alignItems === 'center' ? style : rowStyle(node.children![0])
}

// Taking turns with the spinner, the button moved the rows by the difference, and back.
it('is as tall as the spinner that takes its place', async () => {
  const button = await render(<LoadEarlierMessages isAvailable isLoading={false} onPress={() => {}} />)
  const { minHeight, marginVertical } = rowStyle(button.toJSON() as unknown as Node)
  await button.unmount()
  const spinner = await render(<LoadEarlierMessages isAvailable isLoading onPress={() => {}} />)
  const { height } = rowStyle(spinner.toJSON() as unknown as Node)
  expect(height).toBeGreaterThan(0)
  expect({ minHeight, marginVertical }).toEqual({ minHeight: height, marginVertical: undefined })
})

// The list makes up for a header above the screen that goes away, once it knows that it is: in one
// step with the page that takes it there, every row jumped up by the spinner's height.
it('goes away after the last page has landed, not with it', async () => {
  const log: string[] = []
  function Header () {
    useLayoutEffect(() => () => {
      log.push('header gone')
    }, [])
    return <View />
  }
  function Row ({ id }: { id: unknown }) {
    useLayoutEffect(() => {
      log.push(`row ${id}`)
    }, [id])
    return <View />
  }
  const chat = (ids: string[], isAvailable: boolean) => (
    <MessagesContainer
      messages={ids.map(id => ({ ...DEFAULT_TEST_MESSAGE, _id: id }))}
      user={{ _id: 1 }}
      loadEarlierMessagesProps={{ isAvailable, isLoading: false, onPress: () => {} }}
      renderLoadEarlier={() => <Header />}
      renderMessage={({ currentMessage }) => <Row id={currentMessage._id} />}
    />
  )
  const { rerender } = await renderWithGestureRoot(chat(['new'], true))
  log.length = 0
  await rerender(chat(['new', 'old'], false))
  expect(log).toEqual(['row old', 'header gone'])
})
