import React, { RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Image, ImageProps, ImageSourcePropType, StyleSheet, View } from 'react-native'
import Zoom from 'react-native-zoom-reanimated'

import { IMessage } from '../../Models'
import { getImageSize, ImageSize, rememberImageSize } from './imageSizeCache'

function useImageSize (uri: string | undefined) {
  const [result, setResult] = useState<{ uri: string, size: ImageSize }>()
  useEffect(() => {
    if (!uri)
      return
    const cached = getImageSize(uri)
    if (cached) {
      // Shown again: it is now the last one the cache would drop.
      rememberImageSize(uri, cached)
      return
    }

    let isCurrent = true
    Image.getSize(uri, (width, height) => {
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
        return
      const size = { width, height }
      rememberImageSize(uri, size)
      if (isCurrent)
        setResult({ uri, size })
    }, () => {})
    return () => {
      isCurrent = false
    }
  }, [uri])
  if (!uri)
    return undefined
  return result?.uri === uri ? result.size : getImageSize(uri)
}

/** What a page of the media viewer receives: the built-in `MediaViewerPage`, or `renderPage`. */
export interface MediaViewerPageProps<TMessage extends IMessage = IMessage> {
  /** The message this page shows. */
  message: TMessage
  /** The page's position among the viewer's `items`. */
  index: number
  /** The visible page: the window's width and height. */
  width: number
  height: number
  /** The page's full width, gap included: what the pager scrolls by. */
  pageWidth: number
  /** The pager. A zoomed page scrolls it to hand a swipe past its edge on to the next page. */
  listRef: RefObject<{ scrollToOffset: (params: { offset: number, animated?: boolean }) => void } | null>
  /** Extra props for the page's `<Image>`. */
  imageProps?: Partial<ImageProps>
  /**
   * Tells the viewer the page is zoomed in (or back to fit). While it is, the viewer leaves the
   * gestures to the page: no paging and no drag to close. Pass this page's own `index`.
   */
  onZoomStateChange: (index: number, isZoomed: boolean) => void
}

/** The uri of one image source. react-native-web has no `resolveAssetSource`, and calling it crashed the viewer. */
const sourceUri = (source: Exclude<ImageSourcePropType, unknown[]>): string | undefined => {
  if (Image.resolveAssetSource)
    return Image.resolveAssetSource(source)?.uri
  if (typeof source === 'string')
    return source
  return typeof source === 'object' ? (source as { uri?: string }).uri : undefined
}

/**
 * One photo in the viewer, fitted to the screen and zoomable. Panned to its edge while zoomed,
 * it hands the swipe on to the pager, as Telegram's viewer does.
 */
export function MediaViewerPage<TMessage extends IMessage = IMessage> ({ message, index, width, height, pageWidth, listRef, imageProps, onZoomStateChange }: MediaViewerPageProps<TMessage>) {
  const source: ImageSourcePropType = imageProps?.source ?? { uri: message.image }
  const uri = Array.isArray(source) ? undefined : sourceUri(source as Exclude<ImageSourcePropType, unknown[]>)
  const size = useImageSize(uri)
  const sourceKey = Array.isArray(source) ? JSON.stringify(source.map(candidate => candidate.uri)) : uri
  const zoomSession = useMemo(() => ({ index, sourceKey }), [index, sourceKey])
  const activeZoom = useRef<{ session: typeof zoomSession, isZoomed: boolean } | null>(null)
  const onZoomRef = useRef(onZoomStateChange)
  useLayoutEffect(() => {
    onZoomRef.current = onZoomStateChange
  })
  useLayoutEffect(() => {
    const zoom = { session: zoomSession, isZoomed: false }
    activeZoom.current = zoom
    return () => {
      activeZoom.current = null
      if (zoom.isZoomed)
        onZoomRef.current(zoomSession.index, false)
    }
  }, [zoomSession])
  const scale = size ? Math.min(width / size.width, height / size.height) : 1
  const imageStyle = size
    ? { width: size.width * scale, height: size.height * scale }
    : { width, height }

  return (
    <View style={[styles.page, { width: pageWidth }]}>
      <View style={[styles.center, { width, height }]}>
        <Zoom
          key={`${index}:${sourceKey ?? ''}`}
          enableGallerySwipe
          parentScrollRef={listRef}
          currentIndex={index}
          itemWidth={pageWidth}
          onZoomStateChange={isZoomed => {
            const zoom = activeZoom.current
            if (zoom?.session === zoomSession) {
              zoom.isZoomed = isZoomed
              onZoomRef.current(index, isZoomed)
            }
          }}
        >
          <Image style={imageStyle} resizeMode='contain' {...imageProps} source={source} />
        </Zoom>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
