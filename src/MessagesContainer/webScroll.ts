import { AnimatedList } from './types'

type Scroll = (...args: unknown[]) => void

/** The browser's element of the list's scroll view, with what React Native Web puts on it. */
interface WebScrollElement {
  scrollTop: number
  scrollLeft: number
  scroll?: Scroll
  scrollTo: Scroll
  getInnerViewNode?: () => unknown
  /** What Legend List calls the same view. */
  getContentNode?: () => unknown
}

interface ScrollPlace {
  top?: number
  left?: number
}

const fitted = new WeakSet<WebScrollElement>()

const isScrollPlace = (options: unknown): options is ScrollPlace =>
  typeof options === 'object' && !!options && ('top' in options || 'left' in options)

/**
 * Has the list's scroll view on the web answer to Legend List as a browser's does.
 *
 * To keep the rows in place Legend List corrects the scroll, and on iOS it asks for it with the browser's
 * `scrollTo({ top, left, behavior })`. React Native Web puts a `scrollTo` of its own on the element, for
 * `{ x, y, animated }`: with no `y` it took it for 0, and the chat set out for its first message.
 *
 * Near its end the list makes the content taller for a moment, to have where to scroll. It looks for it
 * under its own name: without one the browser cut the scroll short, and the rows moved by the rest.
 */
export function fitWebScroll (list: AnimatedList) {
  const element = list.getNativeScrollRef?.() as unknown as WebScrollElement | null | undefined
  if (!element?.scrollTo || fitted.has(element))
    return
  fitted.add(element)
  element.getContentNode ??= element.getInnerViewNode

  const { scrollTo } = element
  element.scrollTo = (...args) => {
    const [options] = args
    if (!isScrollPlace(options)) {
      scrollTo(...args)
    } else if (element.scroll) {
      element.scroll(options)
    } else {
      element.scrollTop = options.top ?? element.scrollTop
      element.scrollLeft = options.left ?? element.scrollLeft
    }
  }
}
