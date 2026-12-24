import { RefObject, useCallback, useEffect, useState } from 'react'
import { Easing, runOnJS, SharedValue, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated'

import { NEWEST_SLOP } from './listState'
import { PageDownReturn } from './pageDownReturn'
import { distanceFromNewest, isListResized, ListSizes, pageDownAfterMove } from './pageDownTravel'
import { AnimatedList } from './types'

// The pagedown button comes up from 80 below at 0.7 scale and fades in, over 280ms on a
// decelerate curve.
const SCROLL_BUTTON_SHOW = { duration: 280, easing: Easing.out(Easing.quad) }

interface ScrollToBottomOptions {
  forwardRef: RefObject<AnimatedList | null> | undefined
  scrollOffset: SharedValue<number>
  contentHeight: SharedValue<number>
  listHeight: SharedValue<number>
  scrollToBottomOffset: number
  pageDownReturn: PageDownReturn | null
  /** Set when the list scrolls itself to keep its rows in place, not because the user scrolled. */
  isScrollAdjusting: SharedValue<boolean>
  /** The room the keyboard, or a panel in its place, takes at the bottom of the list. */
  lift: SharedValue<number>
  /** The list goes to its newest message by itself. */
  isFollowingEnd: SharedValue<boolean>
}

/**
 * When the scroll-to-bottom button shows, from the list's scroll offset on the UI thread, and
 * what pressing it does.
 */
export function useScrollToBottom ({
  forwardRef,
  scrollOffset,
  contentHeight,
  listHeight,
  scrollToBottomOffset,
  pageDownReturn,
  isScrollAdjusting,
  lift,
  isFollowingEnd,
}: ScrollToBottomOptions) {
  const scrollToBottomOpacity = useSharedValue(0)
  const isScrollingDown = useSharedValue(false)
  // Scroll-to-bottom button logic: scroll travelled
  // since the last change, whether the button came up from scrolling, and how far the viewport
  // is from the newest message.
  const scrollTravel = useSharedValue(0)
  const isShownByScroll = useSharedValue(false)
  const isReturnDue = useSharedValue(false)
  const distanceFromNewestSV = useSharedValue(0)
  const lastScrolledY = useSharedValue(0)
  const lastSizes = useSharedValue<ListSizes>({ contentHeight: 0, listHeight: 0, lift: 0 })
  const isLookPending = useSharedValue(false)
  const [isScrollToBottomVisible, setIsScrollToBottomVisible] = useState(false)

  // Whether the scroll-to-bottom button should be showing. Written from the scroll
  // worklet (UI thread) and from `doScrollToBottom` (JS); the reaction below is the
  // single place that reacts to it changing, so the JS thread is only involved on a
  // genuine transition rather than on every scroll frame.
  const isScrollToBottomShown = useSharedValue(false)

  useAnimatedReaction(
    () => isScrollToBottomShown.value,
    (isVisible, previous) => {
      if (isVisible === previous)
        return

      // Mount the button before fading it in; unmount only once it has faded out.
      if (isVisible)
        runOnJS(setIsScrollToBottomVisible)(true)

      scrollToBottomOpacity.set(withTiming(isVisible ? 1 : 0, SCROLL_BUTTON_SHOW, isFinished => {
        if (isFinished && !isVisible)
          runOnJS(setIsScrollToBottomVisible)(false)
      }))
    })

  const returnToMessageId = pageDownReturn?.messageId ?? null
  // A jump to a quoted message brings the button up, whatever the scroll did: at once in the history, and
  // from the newest message as the list leaves that (`pageDownAfterMove`).
  useEffect(() => {
    const isAway = distanceFromNewestSV.get() > NEWEST_SLOP
    isReturnDue.set(returnToMessageId != null && !isAway)
    if (returnToMessageId == null || !isAway)
      return

    isShownByScroll.set(false)
    isScrollToBottomShown.set(true)
  }, [returnToMessageId, isReturnDue, distanceFromNewestSV, isShownByScroll, isScrollToBottomShown])

  const doScrollToBottom = useCallback((animated: boolean = true) => {
    isScrollingDown.set(true)
    isScrollToBottomShown.set(false)
    isShownByScroll.set(false)
    scrollTravel.set(0)

    forwardRef?.current?.scrollToEnd({ animated })
  }, [forwardRef, isScrollingDown, isScrollToBottomShown, isShownByScroll, scrollTravel])

  const goBackFromQuote = pageDownReturn?.goBack
  const handleScrollToBottomPress = useCallback(() => {
    if (returnToMessageId != null && goBackFromQuote) {
      goBackFromQuote()
      return
    }

    doScrollToBottom()
  }, [doScrollToBottom, returnToMessageId, goBackFromQuote])

  // Scroll state, on the UI thread from the list's scroll offset: how far the viewport is from
  // the newest message decides the scroll-to-bottom button.
  useAnimatedReaction(
    () => ({ y: scrollOffset.get(), content: contentHeight.get(), room: lift.get() }),
    () => {
      // Looked at once a frame, when all of it has arrived. The keyboard lifts the list by as much
      // as it takes, which leaves the newest message no nearer, but the scroll and the lift get
      // here one after the other: taken one at a time they read as a keyboard's height of
      // scrolling, and brought the button up over a chat scrolled into its history.
      if (isLookPending.get())
        return
      isLookPending.set(true)
      requestAnimationFrame(() => {
        isLookPending.set(false)
        const y = scrollOffset.get()
        if (y !== lastScrolledY.get()) {
          isScrollingDown.set(lastScrolledY.get() < y)
          lastScrolledY.set(y)
        }

        // The list changing height (the composer growing) is not the user scrolling: its height
        // and the scroll that keeps the rows in place arrive apart, and counted as travel they
        // brought the button up and took it away again.
        const sizes = { contentHeight: contentHeight.get(), listHeight: listHeight.get(), lift: lift.get() }
        const isResized = isListResized(lastSizes.get(), sizes) || isScrollAdjusting.get()
        lastSizes.set(sizes)
        isScrollAdjusting.set(false)

        const next = pageDownAfterMove({
          isShown: isScrollToBottomShown.get(),
          isShownByScroll: isShownByScroll.get(),
          isReturnDue: isReturnDue.get(),
          travel: scrollTravel.get(),
          distance: distanceFromNewestSV.get(),
        }, {
          distance: distanceFromNewest(sizes.contentHeight, sizes.listHeight, y, sizes.lift),
          isResized,
          isFollowingEnd: isFollowingEnd.get(),
        }, scrollToBottomOffset)
        distanceFromNewestSV.set(next.distance)
        scrollTravel.set(next.travel)
        isScrollToBottomShown.set(next.isShown)
        isShownByScroll.set(next.isShownByScroll)
        isReturnDue.set(next.isReturnDue)
      })
    })

  return {
    scrollToBottomOpacity,
    isScrollToBottomVisible,
    isScrollToBottomShown,
    isShownByScroll,
    distanceFromNewestSV,
    handleScrollToBottomPress,
  }
}
