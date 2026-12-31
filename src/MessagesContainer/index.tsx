import React, { useCallback, useContext, useMemo } from 'react'
import { Platform, ScrollViewProps, View } from 'react-native'
import { KeyboardAwareLegendList } from '@legendapp/list/keyboard'
import { AnimatedLegendList } from '@legendapp/list/reanimated'
import Animated, { useAnimatedRef, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated'
import { BubbleGradientContext, BubbleGradientStore } from '../components/BubbleBackground'
import { KeyboardLiftedOverlay, useKeyboardLiftContext } from '../components/keyboardLift'
import { SendFlightList, SendFlightListContext } from '../components/sendFlightTarget'
import { useIsKeyboardVisible } from '../hooks/useIsKeyboardVisible'
import { useScrollIndicatorHiddenByKeyboard } from '../hooks/useScrollIndicatorHiddenByKeyboard'
import { useTheme, useThemedStyles } from '../hooks/useTheme'
import { IMessage } from '../Models'
import stylesCommon from '../styles'
import { TypingIndicatorListAnimationContext } from '../TypingIndicator'
import { DayAnimated } from './components/DayAnimated'
import { floatingDayFade } from './components/dayLayout'
import { ScrollToBottomButton } from './components/ScrollToBottomButton'
import { EarlyMountContext } from './earlyMount'
import { ListFrame } from './ListFrame'
import { headerShift } from './listFrameHold'
import { useFollowingEnd, useListState } from './listState'
import { PageDownReturnContext } from './pageDownReturn'
import { MessageRowConfigContext, RowTargetsContext } from './rowConfig'
import { MessageRowStore, MessageRowStoreContext } from './rowStore'
import { settleRowSize } from './settleRowSize'
import styles, { createThemedStyles } from './styles'
import { MessagesContainerProps, DaysPositions } from './types'
import { useCellLayouts } from './useCellLayouts'
import { useChained } from './useChained'
import { useDaysPositions } from './useDaysPositions'
import { useFollowEnd } from './useFollowEnd'
import { useFrameGeometry } from './useFrameGeometry'
import { useHoldRowsOnPrepend } from './useHoldRowsOnPrepend'
import { useKeepBottomEdge } from './useKeepBottomEdge'
import { useLeaveEnd } from './useLeaveEnd'
import { useLiftScroll } from './useLiftScroll'
import { useListChrome } from './useListChrome'
import { useListLift } from './useListLift'
import { useListMetrics, useRowsHeight } from './useListMetrics'
import { useListTrips } from './useListTrips'
import { useMessageRows } from './useMessageRows'
import { useNeededHeight } from './useNeededHeight'
import { usePageDownUnread } from './usePageDownUnread'
import { useScrollActivity } from './useScrollActivity'
import { useScrollInStep } from './useScrollInStep'
import { useScrollToBottom } from './useScrollToBottom'
import { useTapToCloseKeyboard, useTapToClosePanels } from './useTapToClosePanels'
import { useViewabilityPairs } from './viewability'

// An offset no keyboard comes up to: nothing of one is left for the list to make room for by itself.
const OUT_OF_THE_KEYBOARDS_REACH = 1e6

// Legend List asks its scroll view for an event every 0 ms, which React Native Web takes for one as the
// scroll starts and one as it ends: no row was drawn in between. With a scroll view of its own the
// animated list asks for one every millisecond. iOS and Android must not get the prop, not even as
// `undefined`: it takes the place of the scroll view the keyboard-aware list comes with.
const WEB_SCROLL_VIEW = {
  renderScrollComponent: (props: ScrollViewProps) => <Animated.ScrollView {...props} />,
}

export * from './types'

export const MessagesContainer = <TMessage extends IMessage>(props: MessagesContainerProps<TMessage>) => {
  const {
    messages = [],
    user,
    isInverted = true,
    listProps,
    isScrollToBottomEnabled = true,
    isScrollToBottomBadgeEnabled = true,
    // How far to scroll before the scroll-to-bottom button comes up.
    scrollToBottomOffset = 100,
    isAlignedTop = false,
    scrollToBottomStyle,
    scrollToBottomContentStyle,
    loadEarlierMessagesProps,
    forwardRef,
    scrollToBottomComponent: scrollToBottomComponentProp,
    renderScrollToBottomUnreadCount,
    renderDay: renderDayProp,
    isDayAnimationEnabled = true,
  } = props

  const themedStyles = useThemedStyles(createThemedStyles)
  const theme = useTheme()

  // `'auto'` is the only mode that cares about the keyboard, so the other two never
  // subscribe - and never re-render the whole list when the keyboard moves.
  const isKeyboardVisible = useIsKeyboardVisible(isAlignedTop === 'auto')

  const isTopAligned = isAlignedTop === 'auto'
    ? !isKeyboardVisible
    : isAlignedTop === true
  // The list renders oldest first, top to bottom, and a conversation shorter than the list sits
  // at its bottom - unless `isAlignedTop` says otherwise.
  const alignItemsAtEnd = !isTopAligned

  const {
    isListLaidOut,
    listCellTransition,
    listHeight,
    contentHeight,
    scrollOffset,
    sharedValues,
    rowsHeight,
    headerSize,
    footerSize,
    scrolledY,
    onLayoutList,
    onContentSizeChange,
    onMetricsChange,
    maintainScrollAtEnd,
    isFollowTakenFurther,
    drawDistance,
    onLoad,
    setEarlyMountView,
    onRowCommit,
  } = useListMetrics(listProps)
  const isScrollAdjusting = useSharedValue(false)
  const scrollRef = useAnimatedRef<Animated.ScrollView>()

  // The app's padding goes on top of the list's own, rather than in its place.
  const listContentStyle = listProps?.contentContainerStyle
  const isListEmpty = messages.length === 0
  const contentContainerStyle = useMemo(
    () => [styles.messagesContainer, isListEmpty && styles.emptyList, listContentStyle],
    [isListEmpty, listContentStyle]
  )

  // In a chat the keyboard covers the list's bottom; the list goes up in step with the composer, so
  // the rows above it stay there (#36). Not in a browser: the keyboard-aware list does not know its
  // offset there, and lifted to near the top of the history. `ListFrame` makes the list shorter instead.
  const chatKeyboardLift = useKeyboardLiftContext()
  const keyboardLift = Platform.OS === 'web' ? null : chatKeyboardLift
  const isLifted = keyboardLift != null
  // The height there is for the rows, the one they take and the one of the frame they are in.
  const available = useSharedValue(0)
  const rowsNeed = useNeededHeight({ rowsHeight, headerSize, footerSize, contentContainerStyle })
  const frameHeight = useSharedValue(0)
  const scrollInStep = useScrollInStep(scrollRef)
  const listLift = useListLift({
    keyboardLift,
    needed: rowsNeed,
    available,
    frameHeight,
    scrollOffset,
    isTopAligned: !(listProps?.alignItemsAtEnd ?? alignItemsAtEnd),
  })
  const { raise, extra, lift, room } = listLift
  const needed = useDerivedValue(() => rowsNeed.value + lift.value)
  const frame = useFrameGeometry({ available, frameHeight, raise })
  // How far the rows are scrolled past the top of what is on screen, which the list's frame can
  // reach above of, or start below. The floating date and the date separators meet there.
  const visibleY = useDerivedValue(() => scrolledY.value - frame.top.value)
  // The rows at the bottom edge stay put when the list is resized: natively through `ListFrame`,
  // and on the web, which has no such frame, with a scroll from the list's `onLayout`.
  const keepBottomEdgeOnLayout = useKeepBottomEdge({
    forwardRef,
    isScrollAdjusting,
    listHeight,
    onLayoutList,
  })
  const handleLayoutList = Platform.OS === 'web' ? keepBottomEdgeOnLayout : onLayoutList
  const listState = useListState(forwardRef)
  // The lift is a native scroll, and Android shows the scroll bar for it: hidden from the
  // keyboard's move until the user's next drag, and the app's to set otherwise.
  const [isIndicatorHidden, onUserDrag] = useScrollIndicatorHiddenByKeyboard(isLifted && Platform.OS === 'android')
  const { cellLayout, onItemSizeChanged } = useCellLayouts(listState, isListLaidOut)

  const daysPositions = useSharedValue<DaysPositions>({})
  // The date (createdAt ms) the floating day header is currently rendering. Used to
  // keep the inline separator visible until the header's text has caught up, hiding
  // the 1-frame JS-thread lag of the header on each day change.
  const floatingRenderedDate = useSharedValue<number | undefined>(undefined)
  const {
    isScrollActive,
    floatingDayOpacity,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    isFlung,
  } = useScrollActivity()

  const isScreenGradient = !!theme.bubble.outgoingGradient && theme.bubble.outgoingGradient.length > 1 &&
    theme.bubble.outgoingGradientMode === 'screen'
  const gradientStore = useMemo((): BubbleGradientStore | null => isScreenGradient
    ? { scrolledY, listHeight, cellLayout, isInverted: false }
    : null
  , [isScreenGradient, scrolledY, listHeight, cellLayout])

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{
      translateY: headerShift({
        frameTop: frame.top.value,
        frameHeight: frameHeight.value || available.value,
        needed: rowsNeed.value,
      }),
    }],
  }))
  const { ListHeaderComponent, ListFooterComponent, renderChatEmpty, onStartReached } = useListChrome(props, headerStyle)

  const pageDownReturn = useContext(PageDownReturnContext)
  const isFollowingEnd = useFollowingEnd(isListLaidOut, listState)
  // Raised beyond the composer, the list is that much nearer to its end than its offset says.
  const liftToEnd = useDerivedValue(() => lift.value - extra.value)
  const {
    scrollToBottomOpacity,
    isScrollToBottomVisible,
    isScrollToBottomShown,
    isShownByScroll,
    distanceFromNewestSV,
    handleScrollToBottomPress,
  } = useScrollToBottom({
    forwardRef,
    scrollOffset,
    contentHeight,
    listHeight,
    scrollToBottomOffset,
    pageDownReturn,
    isScrollAdjusting,
    lift: liftToEnd,
    isFollowingEnd,
  })
  const still = useSharedValue(false)
  useLiftScroll({
    scroll: scrollInStep,
    scrollOffset,
    contentHeight,
    listHeight,
    lift,
    room,
    isMoving: keyboardLift?.isMoving ?? still,
    isDragged: keyboardLift?.isDragged ?? still,
  })
  useFollowEnd({
    scrollRef,
    scrollOffset,
    contentHeight,
    listHeight,
    lift,
    isKeyboardMoving: keyboardLift?.isMoving ?? still,
    isFollowingEnd,
    isTakenFurther: isFollowTakenFurther,
  })

  const dayOpacity = useDerivedValue(() =>
    floatingDayFade(floatingDayOpacity.value, needed.value + raise.value - extra.value, available.value || listHeight.value))

  const { rowStore, orderedData, initialScroll, rowConfig, rowTargets, renderItem, keyExtractor } = useMessageRows(props, {
    scrolledY: visibleY,
    daysPositions,
    listHeight,
    floatingRenderedDate,
    floatingDayOpacity: dayOpacity,
  })

  const { listRef, alwaysRender, maintainVisibleContentPosition, callOffTrip } = useListTrips({
    forwardRef,
    listProps,
    frameTop: frame.top,
    room,
    scrollOffset,
    keyboardLift,
    rows: orderedData,
  })

  // For the circle of a sent take, which flies into its new message while the list scrolls to it.
  const sendFlightList = useMemo((): SendFlightList => ({
    getScroller: () => scrollRef.current?.getNativeScrollRef?.() as ReturnType<SendFlightList['getScroller']>,
    offset: scrollOffset,
    getEnd: () => {
      const state = listState()
      return state && Math.max(0, state.contentLength - state.scrollLength)
    },
  }), [scrollRef, scrollOffset, listState])

  useHoldRowsOnPrepend(forwardRef, orderedData)

  const { unreadCount, markRowsSeen } = usePageDownUnread({
    messages,
    isInverted,
    userId: user?._id,
    isScrollToBottomEnabled,
    isScrollToBottomBadgeEnabled,
    isScrollToBottomVisible,
    distanceFromNewestSV,
    isShownByScroll,
    isScrollToBottomShown,
    listState,
    pageDownReturn,
  })

  const viewabilityPairs = useViewabilityPairs(listProps, markRowsSeen, rowStore, orderedData)

  useDaysPositions({
    messages,
    isInverted,
    isListLaidOut,
    isDayAnimationEnabled,
    listState,
    daysPositions,
  })

  useRowsHeight(isListLaidOut, listState, rowsHeight, orderedData)

  const { onListTouchStart, onListTouchEnd } = useTapToClosePanels()
  const leaveEnd = useLeaveEnd(forwardRef, listState)
  const handleListTouchStart = useChained(onListTouchStart, leaveEnd?.onTouchStart)
  const { onResponderGrant, onResponderRelease } = useTapToCloseKeyboard({
    isEnabled: listProps?.keyboardShouldPersistTaps !== 'always',
    isFlung,
  })

  // The list's own handlers run first, then the app's from `listProps` (they used to be dropped).
  const onTouchScroll = useChained(callOffTrip, onUserDrag)
  const onBeginDrag = useChained(onScrollBeginDrag, onTouchScroll)
  const handleScrollBeginDrag = useChained(onBeginDrag, listProps?.onScrollBeginDrag)
  const handleScrollEndDrag = useChained(onScrollEndDrag, listProps?.onScrollEndDrag)
  const handleMomentumScrollBegin = useChained(onMomentumScrollBegin, listProps?.onMomentumScrollBegin)
  const handleMomentumScrollEnd = useChained(onMomentumScrollEnd, listProps?.onMomentumScrollEnd)
  const handleResponderGrant = useChained(onResponderGrant, listProps?.onResponderGrant)
  const handleResponderRelease = useChained(onResponderRelease, listProps?.onResponderRelease)
  const handleContentSizeChange = useChained(onContentSizeChange, listProps?.onContentSizeChange)
  const onRowSizeChanged = useCallback((change: { itemKey: string, previous: number, size: number }) => {
    settleRowSize(listState()?.sizes, change)
    onItemSizeChanged(change)
  }, [listState, onItemSizeChanged])
  const handleItemSizeChanged = useChained(onRowSizeChanged, listProps?.onItemSizeChanged)
  const handleMetricsChange = useChained(onMetricsChange, listProps?.onMetricsChange)

  // Memoized, so a render of the container that leaves the list's inputs alone - a status
  // change or a reaction, which keep the data's identity - does not walk the list's rows.
  const appShowsIndicator = listProps?.showsVerticalScrollIndicator
  const ListComponent = isLifted ? KeyboardAwareLegendList : AnimatedLegendList
  const keyboardProps = useMemo(
    () => !isLifted
      ? undefined
      : {
        // The list makes room for what lifts the chat, and `useLiftScroll` scrolls it. What the
        // keyboard-aware list does about the keyboard by itself is kept out of that for good.
        keyboardOffset: OUT_OF_THE_KEYBOARDS_REACH,
        freeze: true,
        contentInsetEndAdjustment: room,
        showsVerticalScrollIndicator: (appShowsIndicator ?? true) && !isIndicatorHidden,
      },
    [isLifted, room, appShowsIndicator, isIndicatorHidden]
  )
  const listEngine = useMemo(() => (
    <ListComponent
      ref={listRef}
      keyExtractor={keyExtractor}
      data={orderedData}
      renderItem={renderItem}
      // Between a one-line message and a longer one. Guessed too tall, the first draw comes out
      // short of the screen at some heights, and the chat waits for a second round of layout.
      estimatedItemSize={48}
      // Oldest first, top to bottom: no inverted list, no flipped rows.
      alignItemsAtEnd={alignItemsAtEnd}
      {...initialScroll}
      maintainScrollAtEnd={maintainScrollAtEnd}
      // Rows that move (a message arriving, a row growing a reaction, the typing bubble
      // coming or going) slide to their new place instead of jumping there.
      itemLayoutAnimation={listCellTransition}
      sharedValues={sharedValues}
      refScrollView={scrollRef}
      {...Platform.OS === 'web' ? WEB_SCROLL_VIEW : undefined}
      style={styles.list}
      ListEmptyComponent={renderChatEmpty}
      ListHeaderComponent={ListHeaderComponent}
      ListFooterComponent={ListFooterComponent}
      onStartReached={onStartReached}
      onStartReachedThreshold={0.1}
      keyboardDismissMode='interactive'
      keyboardShouldPersistTaps='handled'
      {...listProps}
      {...keyboardProps}
      alwaysRender={alwaysRender}
      maintainVisibleContentPosition={maintainVisibleContentPosition}
      drawDistance={drawDistance}
      onLoad={onLoad}
      contentContainerStyle={contentContainerStyle}
      onScrollBeginDrag={handleScrollBeginDrag}
      onScrollEndDrag={handleScrollEndDrag}
      onMomentumScrollBegin={handleMomentumScrollBegin}
      onMomentumScrollEnd={handleMomentumScrollEnd}
      onResponderGrant={handleResponderGrant}
      onResponderRelease={handleResponderRelease}
      onContentSizeChange={handleContentSizeChange}
      onItemSizeChanged={handleItemSizeChanged}
      onMetricsChange={handleMetricsChange}
      onViewableItemsChanged={undefined}
      viewabilityConfig={undefined}
      viewabilityConfigCallbackPairs={viewabilityPairs}
      onLayout={handleLayoutList}
    />
  ), [ListComponent, keyboardProps, listRef, alwaysRender, maintainVisibleContentPosition, scrollRef, keyExtractor, orderedData, renderItem, alignItemsAtEnd, listCellTransition, initialScroll, maintainScrollAtEnd, sharedValues, renderChatEmpty, ListHeaderComponent, ListFooterComponent, onStartReached, listProps, drawDistance, onLoad, contentContainerStyle, handleScrollBeginDrag, handleScrollEndDrag, handleMomentumScrollBegin, handleMomentumScrollEnd, handleResponderGrant, handleResponderRelease, handleContentSizeChange, handleItemSizeChanged, handleMetricsChange, viewabilityPairs, handleLayoutList])

  const list = (
    <View
      ref={setEarlyMountView}
      style={[styles.contentContainerStyle, themedStyles.root, stylesCommon.fill]}
      {...leaveEnd}
      onTouchStart={handleListTouchStart}
      onTouchEnd={onListTouchEnd}
    >
      <ListFrame
        geometry={frame}
        scroll={scrollInStep}
        scrollOffset={scrollOffset}
        listHeight={listHeight}
        contentHeight={contentHeight}
        listLift={listLift}
        needed={needed}
        isEmpty={orderedData.length === 0}
        isTopAligned={!(listProps?.alignItemsAtEnd ?? alignItemsAtEnd)}
        isScrollAdjusting={isScrollAdjusting}
      >
        {listEngine}
      </ListFrame>
      <KeyboardLiftedOverlay>
        <ScrollToBottomButton
          isEnabled={isScrollToBottomEnabled}
          isVisible={isScrollToBottomVisible}
          opacity={scrollToBottomOpacity}
          unreadCount={unreadCount}
          onPress={handleScrollToBottomPress}
          style={scrollToBottomStyle}
          contentStyle={scrollToBottomContentStyle}
          scrollToBottomComponent={scrollToBottomComponentProp}
          renderScrollToBottomUnreadCount={renderScrollToBottomUnreadCount}
        />
      </KeyboardLiftedOverlay>
      {isDayAnimationEnabled && (
        <DayAnimated
          scrolledY={visibleY}
          daysPositions={daysPositions}
          listHeight={listHeight}
          isScrollActive={isScrollActive}
          floatingRenderedDate={floatingRenderedDate}
          opacity={dayOpacity}
          renderDay={renderDayProp}
          isLoading={loadEarlierMessagesProps?.isLoading ?? false}
          dateFormat={props.dateFormat}
          dateFormatCalendar={props.dateFormatCalendar}
        />
      )}
    </View>
  )

  const animatedList = (
    <TypingIndicatorListAnimationContext.Provider value>
      {list}
    </TypingIndicatorListAnimationContext.Provider>
  )

  // Always mounted, with `null` outside the screen-gradient theme: wrapping the list only in
  // that theme moved it in the tree whenever the color scheme flipped, and React remounted
  // the whole list - back at the newest message, wherever the user had scrolled.
  return (
    <BubbleGradientContext.Provider value={gradientStore}>
      <MessageRowStoreContext.Provider value={rowStore as unknown as MessageRowStore}>
        <MessageRowConfigContext.Provider value={rowConfig}>
          <RowTargetsContext.Provider value={rowTargets}>
            <EarlyMountContext.Provider value={onRowCommit}>
              <SendFlightListContext.Provider value={sendFlightList}>
                {animatedList}
              </SendFlightListContext.Provider>
            </EarlyMountContext.Provider>
          </RowTargetsContext.Provider>
        </MessageRowConfigContext.Provider>
      </MessageRowStoreContext.Provider>
    </BubbleGradientContext.Provider>
  )
}
