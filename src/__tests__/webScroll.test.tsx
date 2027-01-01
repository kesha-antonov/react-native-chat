import React, { createRef } from 'react'
import { AccessibilityInfo, Platform, ScrollView, ScrollViewProps } from 'react-native'

import { AnimatedList, MessagesContainer } from '../MessagesContainer'
import { fitWebScroll } from '../MessagesContainer/webScroll'
import { DEFAULT_TEST_MESSAGE } from './data'
import { render } from './renderWithGestureRoot'

// The real list: the stand-in of the other tests has a scroll view of its own.
jest.unmock('@legendapp/list/reanimated')

afterEach(() => {
  jest.restoreAllMocks()
})

interface Element {
  scrollTop: number
  scrollLeft: number
  scroll?: jest.Mock
  scrollTo: jest.Mock
  getContentNode?: () => unknown
}

const content = {}
const setup = (has: object = { scroll: jest.fn() }) => {
  const scrollTo = jest.fn()
  const element: Element = Object.assign({ scrollTop: 900, scrollLeft: 0, scrollTo, getInnerViewNode: () => content }, has)
  const list = { getNativeScrollRef: () => element } as unknown as AnimatedList
  fitWebScroll(list)
  return { element, list, scrollTo }
}

// React Native Web's `scrollTo` on the element knows `x`, `y` and `animated`. Legend List keeps the rows in
// place on iOS with the browser's, and each time the chat set out for its first message.
describe('the scroll view of the list, on the web', () => {
  it.each([
    { top: 480, left: 0, behavior: 'auto' },
    { top: 0 },
    { left: 0 },
  ])('goes where a browser would with %j', options => {
    const { element, scrollTo } = setup()
    element.scrollTo(options)
    expect(element.scroll).toHaveBeenCalledWith(options)
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it.each([
    [{ x: 0, y: 480, animated: false }],
    [{ animated: true }],
    [480, 0, false],
    [],
  ])('leaves React Native\'s own calls to React Native Web: %j', (...args) => {
    const { element, scrollTo } = setup()
    element.scrollTo(...args)
    expect(scrollTo).toHaveBeenCalledWith(...args)
    expect(element.scroll).not.toHaveBeenCalled()
  })

  it('moves an element without a `scroll`', () => {
    const { element } = setup({})
    element.scrollTo({ top: 480 })
    expect([element.scrollTop, element.scrollLeft]).toEqual([480, 0])
  })

  it('shows the list its content, once', () => {
    const { element, list } = setup()
    expect(element.getContentNode?.()).toBe(content)
    const { scrollTo } = element
    fitWebScroll(list)
    expect(element.scrollTo).toBe(scrollTo)
  })

  it.each([
    ['its own scroll view', undefined],
    ['one of the app\'s', { renderScrollComponent: (props: ScrollViewProps) => <ScrollView {...props} /> }],
  ])('is fitted in the chat, with %s', async (_, listProps) => {
    jest.replaceProperty(Platform, 'OS', 'web' as typeof Platform.OS)
    // The real list asks, and `resetMocks` takes the answer away after the first test.
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false)
    const ref = createRef<AnimatedList>()
    await render(<MessagesContainer messages={[DEFAULT_TEST_MESSAGE]} user={{ _id: 1 }} forwardRef={ref} listProps={listProps} />)

    const element = ref.current?.getNativeScrollRef() as unknown as { scroll: jest.Mock, scrollTo: (options: object) => void }
    element.scroll = jest.fn()
    element.scrollTo({ top: 480, left: 0, behavior: 'auto' })
    expect(element.scroll).toHaveBeenCalledWith({ top: 480, left: 0, behavior: 'auto' })
  })
})
