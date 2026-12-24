import React, { ComponentProps, useCallback, useDeferredValue, useMemo } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'

import { useTheme } from '../hooks/useTheme'
import { LoadEarlierMessages } from '../LoadEarlierMessages'
import { IMessage } from '../Models'
import stylesCommon from '../styles'
import { TypingIndicator } from '../TypingIndicator'
import { MessagesContainerProps } from './types'

/**
 * What the list draws around the rows: the "Load earlier" header, the typing indicator (or a
 * custom footer), the empty state, and loading earlier messages on reaching the top. `headerStyle` holds
 * the header in sight (`headerShift`).
 */
export function useListChrome<TMessage extends IMessage> (
  props: MessagesContainerProps<TMessage>,
  headerStyle: ComponentProps<typeof Animated.View>['style']
) {
  const {
    isTyping = false,
    renderChatEmpty: renderChatEmptyProp,
    loadEarlierMessagesProps,
    renderTypingIndicator: renderTypingIndicatorProp,
    renderFooter: renderFooterProp,
    renderLoadEarlier: renderLoadEarlierProp,
  } = props

  const theme = useTheme()

  // The incoming bubbles start past the avatar column: the row's 8, then the avatar
  // (pulled 2 towards the edge) and the 11 the tail curls into (see `Avatar`).
  const typingIndicatorAvatarInset = useMemo(() => ({ marginLeft: 8 - 2 + theme.avatar.size + 11 }), [theme.avatar.size])

  const renderTypingIndicator = useCallback(() => {
    if (renderTypingIndicatorProp)
      return renderTypingIndicatorProp()

    return <TypingIndicator isTyping={isTyping} style={[props.isAvatarVisible && typingIndicatorAvatarInset, props.typingIndicatorStyle]} />
  }, [isTyping, renderTypingIndicatorProp, props.isAvatarVisible, typingIndicatorAvatarInset, props.typingIndicatorStyle])

  // Only a custom footer is handed the props, so only then does it depend on them - the
  // typing indicator would otherwise be rebuilt, and the list with it, on every render.
  // A custom footer takes the typing indicator's place and gets it as the second argument, to keep
  // it next to its own content.
  const footerProps = renderFooterProp ? props : undefined
  const ListFooterComponent = useMemo(() => (
    <>
      {renderFooterProp ? renderFooterProp(footerProps!, renderTypingIndicator()) : renderTypingIndicator()}
    </>
  ), [renderFooterProp, renderTypingIndicator, footerProps])

  const renderLoadEarlier = useCallback(() => {
    if (loadEarlierMessagesProps?.isAvailable) {
      if (renderLoadEarlierProp)
        return renderLoadEarlierProp(loadEarlierMessagesProps)

      return <LoadEarlierMessages {...loadEarlierMessagesProps} />
    }

    return null
  }, [loadEarlierMessagesProps, renderLoadEarlierProp])

  const emptyContent = useMemo(() => {
    if (!renderChatEmptyProp)
      return null

    return renderChatEmptyProp()
  }, [renderChatEmptyProp])

  const renderChatEmpty = useMemo(() => (
    <View style={stylesCommon.fill}>
      {renderChatEmptyProp ? emptyContent : null}
    </View>
  ), [renderChatEmptyProp, emptyContent])

  const ListHeaderComponent = useMemo(() => {
    const content = renderLoadEarlier()

    if (!content)
      return undefined

    // As tall as what is in it: the list has no height to share with a view that fills.
    return <Animated.View style={headerStyle}>{content}</Animated.View>
  }, [renderLoadEarlier, headerStyle])
  // The last page of earlier messages takes the header away, one commit after it has landed: the
  // list makes up for what is above the screen, and before the page lands the header is not.
  const leavingHeader = useDeferredValue(ListHeaderComponent)

  // The oldest messages are at the top, so infinite scroll loads earlier ones on reaching it.
  const onStartReached = useCallback(() => {
    if (
      loadEarlierMessagesProps &&
      loadEarlierMessagesProps.isAvailable &&
      loadEarlierMessagesProps.isInfiniteScrollEnabled &&
      !loadEarlierMessagesProps.isLoading
    )
      loadEarlierMessagesProps.onPress()
  }, [loadEarlierMessagesProps])

  return {
    ListHeaderComponent: ListHeaderComponent ?? leavingHeader,
    ListFooterComponent,
    renderChatEmpty,
    onStartReached,
  }
}
