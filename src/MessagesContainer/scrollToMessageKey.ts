import { AnimatedList } from './types'

type ScrollToKeyParams = Parameters<AnimatedList['scrollToKey']>[0]

// The scrolls to a message each list is running, until Legend List settles them.
const scrollsRunning = new WeakMap<AnimatedList, number>()

/**
 * Scrolls the list to a message's row (a quote, the now-playing bar, `chatRef.scrollToMessage`)
 * and keeps count of it until Legend List settles it, so the container knows the list is on its
 * way somewhere. Done once it has.
 */
export function scrollToMessageKey (list: AnimatedList | null | undefined, params: ScrollToKeyParams) {
  if (!list)
    return Promise.resolve()

  scrollsRunning.set(list, (scrollsRunning.get(list) ?? 0) + 1)
  const settle = () => {
    const count = (scrollsRunning.get(list) ?? 1) - 1
    if (count > 0)
      scrollsRunning.set(list, count)
    else
      scrollsRunning.delete(list)
  }
  return Promise.resolve(list.scrollToKey(params)).then(settle, settle)
}

export const isScrollingToMessage = (list: AnimatedList) => scrollsRunning.has(list)
