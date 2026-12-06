import { useContext, useInsertionEffect, useLayoutEffect, useState } from 'react'
import type { ViewabilityConfigCallbackPair } from '@legendapp/list/react-native'

import { MediaPlaybackContext, MediaPlaybackController } from '../components/mediaPlayback'
import { IMessage } from '../Models'
import { getMessageRowKey } from '../utils'
import { MessageRowStore } from './rowStore'
import { AnimatedListProps } from './types'

// Any pixel of a row on screen counts: the playing round note floats only once
// its row has left the list entirely.
const ROW_ON_SCREEN_CONFIG = { itemVisiblePercentThreshold: 0 }

type ViewableItemsChanged = NonNullable<ViewabilityConfigCallbackPair['onViewableItemsChanged']>

/**
 * The list reads its viewability callbacks once, at mount, so they are permanent and forward to
 * what the latest commit handed over (the list only reports after a commit). A plain object
 * rather than refs: the callbacks are built while rendering, and React Compiler rejects a
 * render-time closure over a ref even when nothing calls it until later.
 */
function createViewabilityRelay (
  initialMediaController: MediaPlaybackController | null,
  initialConsumer: ViewableItemsChanged | null | undefined,
  rowStore: MessageRowStore
) {
  let mediaController = initialMediaController
  let markRowsSeen: (keys: string[]) => void = () => {}
  let consumer = initialConsumer
  let visibleKeys: string[] | undefined
  const reportVisibleMessages = () => {
    if (!visibleKeys || !mediaController)
      return

    const ids: (string | number)[] = []
    for (const key of visibleKeys) {
      const message = rowStore.getMessageByKey(key)
      if (message)
        ids.push(message._id)
    }
    mediaController.setViewableMessages(ids, visibleKeys)
  }
  const onRowsViewable: ViewableItemsChanged = ({ viewableItems }) => {
    const keys: string[] = []
    for (const { item } of viewableItems)
      if (item)
        keys.push(getMessageRowKey(item))
    visibleKeys = keys
    reportVisibleMessages()
    markRowsSeen(keys)
  }
  const onConsumerViewable: ViewableItemsChanged = info => consumer?.(info)
  const update = (next: {
    mediaController: MediaPlaybackController | null
    markRowsSeen: (keys: string[]) => void
    consumer: ViewableItemsChanged | null | undefined
  }) => {
    mediaController = next.mediaController
    markRowsSeen = next.markRowsSeen
    consumer = next.consumer
  }
  return { onRowsViewable, onConsumerViewable, reportVisibleMessages, update }
}

/**
 * The list's `viewabilityConfigCallbackPairs`: which rows are on screen, for the floating round
 * note and the page-down counter, with a consumer's own handler folded in.
 */
export function useViewabilityPairs<TMessage extends IMessage> (
  listProps: AnimatedListProps<TMessage> | undefined,
  markRowsSeen: (keys: string[]) => void,
  rowStore: MessageRowStore<TMessage>,
  orderedData: TMessage[]
) {
  // Which rows are on screen, for the floating round note. The list reads viewability
  // callbacks once, at mount, and FlatList refuses
  // `onViewableItemsChanged` alongside `viewabilityConfigCallbackPairs`, so a
  // consumer's own handler is folded into the pairs here, read through a relay.
  const mediaController = useContext(MediaPlaybackContext)
  const [viewabilityRelay] = useState(() => createViewabilityRelay(mediaController, listProps?.onViewableItemsChanged, rowStore))
  const [viewabilityPairs] = useState(() => {
    const pairs: ViewabilityConfigCallbackPair[] = [{
      viewabilityConfig: ROW_ON_SCREEN_CONFIG,
      onViewableItemsChanged: viewabilityRelay.onRowsViewable,
    }]
    if (listProps?.viewabilityConfigCallbackPairs)
      pairs.push(...listProps.viewabilityConfigCallbackPairs)
    else if (listProps?.onViewableItemsChanged)
      pairs.push({
        // FlatList's own default when a handler comes without a config.
        viewabilityConfig: listProps.viewabilityConfig ?? { viewAreaCoveragePercentThreshold: 0 },
        onViewableItemsChanged: viewabilityRelay.onConsumerViewable,
      })
    if (pairs.length === 1)
      return pairs

    const usedIds = new Set(pairs.map(pair => pair.viewabilityConfig.id))
    let nextId = 0
    for (const [index, pair] of pairs.entries()) {
      if (pair.viewabilityConfig.id !== undefined)
        continue

      let id = `chat-viewability-${nextId++}`
      while (usedIds.has(id))
        id = `chat-viewability-${nextId++}`
      pairs[index] = { ...pair, viewabilityConfig: { ...pair.viewabilityConfig, id } }
    }
    return pairs
  })

  const consumerOnViewableItemsChanged = listProps?.onViewableItemsChanged
  // An insertion effect runs before any layout effect, the list's own included, so a report
  // made while the list commits already reaches this render's handlers.
  useInsertionEffect(() => {
    viewabilityRelay.update({ mediaController, markRowsSeen, consumer: consumerOnViewableItemsChanged })
  })
  useLayoutEffect(() => {
    viewabilityRelay.reportVisibleMessages()
  }, [viewabilityRelay, orderedData])

  return viewabilityPairs
}
