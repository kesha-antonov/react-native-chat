import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  BackHandler,
  LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { useWindowInsets } from '../../components/windowInsets'
import { useColorScheme } from '../../hooks/useColorScheme'
import { useLabels } from '../../hooks/useLabels'
import { useThemedStyles } from '../../hooks/useTheme'
import { warning } from '../../logging'
import { hasImagePicker, hasImagePickerCamera, hasMediaLibrary } from '../../optional'
import { getCurrentLocation, pickDocuments, pickFromSystemGallery, takePhoto } from '../buildMessages'
import { GalleryAsset, toPickedAttachment, useGallery } from '../gallery'
import { AttachmentMenuAction, AttachmentPickers, AttachmentTab, CurrentLocation, PickedAttachment } from '../types'
import { CaptionBar } from './CaptionBar'
import {
  CAPTION_SWAP_MS,
  CLOSE,
  COLUMNS,
  DECELERATE,
  GRID_GAP,
  HEADER,
  OPEN_FRACTION,
  PANEL_HEIGHT,
  REDUCE_MOTION,
  TAB_CONTENT_SHIFT,
  TAB_CONTENT_SPRING,
  TAB_MAX_WIDTH,
  TABS_ROW,
} from './constants'
import { GalleryGrid } from './GalleryGrid'
import { createStyles } from './styles'
import { TabBar } from './TabBar'
import { TabPanel } from './TabPanel'
import { useSheetPresence } from './useSheetPresence'

export interface AttachmentMenuProps {
  /** Renders inside the host view instead of a native modal. */
  inline?: boolean
  visible: boolean
  tabs: AttachmentTab[]
  onClose: () => void
  /** Called with the picks and the caption; the menu closes itself first. */
  onSend: (attachments: PickedAttachment[], caption: string) => void
  /** The app's own pickers, used instead of the Expo ones. */
  pickers?: AttachmentPickers
  /** `false` leaves the Gallery tab to the system picker instead of the in-sheet grid. */
  isGalleryGridEnabled?: boolean
  galleryQuality?: number
  renderBackground?: () => React.ReactNode
  extraAction?: AttachmentMenuAction
}

/**
 * The attachment menu: a sheet with the newest photos (with `expo-media-library`)
 * over a floating pill of tabs. Picking photos numbers them and swaps the tabs for a caption and
 * a "Send N" button; File, Camera and (without the grid) Gallery hand over to the system pickers.
 */
export function AttachmentMenu ({ visible, tabs, onClose, onSend, pickers, isGalleryGridEnabled = true, inline = false, galleryQuality, renderBackground, extraAction }: AttachmentMenuProps) {
  const pickFile = pickers?.file ?? pickDocuments
  const pickCamera = pickers?.camera ?? (hasImagePickerCamera() ? takePhoto : undefined)
  const pickLocation = pickers?.location ?? getCurrentLocation
  const pickSystemGallery = useCallback(() => pickFromSystemGallery(galleryQuality), [galleryQuality])
  const pickGallery = pickers?.gallery ?? (hasImagePicker() ? pickSystemGallery : undefined)
  const styles = useThemedStyles(createStyles)
  const labels = useLabels()
  const isDark = useColorScheme() === 'dark'
  const insets = useWindowInsets()
  const window = useWindowDimensions()
  const [inlineSize, setInlineSize] = useState<{ width: number, height: number }>()
  const screenWidth = (inline ? inlineSize?.width : undefined) ?? window.width
  const screenHeight = (inline ? inlineSize?.height : undefined) ?? window.height
  const onInlineLayout = useCallback(({ nativeEvent: { layout: { width, height } } }: LayoutChangeEvent) => {
    if (width > 0 && height > 0)
      setInlineSize(previous => previous?.width === width && previous.height === height ? previous : { width, height })
  }, [])

  const hasGrid = isGalleryGridEnabled && tabs.includes('gallery') && hasMediaLibrary()
  const contentTabs = useMemo(() => tabs.filter(tab => (tab === 'gallery' && hasGrid) || tab === 'location' || tab === 'gallery'), [tabs, hasGrid])
  const initialTab: AttachmentTab = contentTabs[0] ?? tabs[0] ?? 'gallery'
  const [activeTab, setActiveTab] = useState<AttachmentTab>(initialTab)
  const [selected, setSelected] = useState<GalleryAsset[]>([])
  const [caption, setCaption] = useState('')
  // What Send takes: a photo or letters may come together with the press on it, before a render.
  const draft = useRef<{ selected: GalleryAsset[], caption: string }>({ selected: [], caption: '' })
  const [location, setLocation] = useState<CurrentLocation | 'locating' | null>(null)
  const locationRequest = useRef<object | null>(null)
  const isLocationOpen = useRef(false)
  const resetLocation = useCallback(() => {
    isLocationOpen.current = false
    locationRequest.current = null
  }, [])
  useLayoutEffect(() => {
    isLocationOpen.current = visible
    setLocation(null)
    return resetLocation
  }, [visible, resetLocation])

  const scrollY = useSharedValue(0)
  const gridMode = useSharedValue(inline && !hasGrid ? 0 : 1)
  const captionShown = useSharedValue(0)
  const contentShift = useSharedValue(0)

  const { isMounted, close, sheetStyle, dimStyle } = useSheetPresence(visible, screenHeight)

  // Every open starts fresh.
  const [wasMounted, setWasMounted] = useState(false)
  if (isMounted !== wasMounted) {
    setWasMounted(isMounted)
    if (isMounted) {
      if (activeTab !== initialTab)
        setActiveTab(initialTab)
      if (selected.length)
        setSelected([])
      if (caption)
        setCaption('')
    }
  }
  useLayoutEffect(() => {
    draft.current = { selected: [], caption: '' }
  }, [isMounted])

  const isGridTab = activeTab === 'gallery' && hasGrid
  const gallery = useGallery(isMounted && isGridTab)
  const isGridShown = isGridTab && gallery.status !== 'denied' && gallery.status !== 'unavailable' &&
    !(gallery.status === 'ready' && gallery.assets.length === 0)

  useEffect(() => {
    gridMode.set(withTiming(isGridShown ? 1 : 0, CLOSE))
  }, [isGridShown, gridMode])
  useEffect(() => {
    captionShown.set(withTiming(selected.length > 0 ? 1 : 0, { duration: CAPTION_SWAP_MS, easing: DECELERATE, reduceMotion: REDUCE_MOTION }))
  }, [selected.length, captionShown])

  const dismiss = useCallback(() => {
    resetLocation()
    close(onClose)
  }, [close, onClose, resetLocation])
  useEffect(() => {
    if (!inline || !isMounted)
      return

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss()
      return true
    })
    return () => subscription.remove()
  }, [inline, isMounted, dismiss])
  // Closes the sheet, then runs `action` (a system picker must not present over the sheet).
  const closeThen = useCallback((action: () => void) => {
    resetLocation()
    close(() => {
      onClose()
      action()
    })
  }, [close, onClose, resetLocation])

  const sendPicked = useCallback((attachments: PickedAttachment[], withCaption = '') => {
    if (attachments.length)
      onSend(attachments, withCaption)
  }, [onSend])

  // The system picker opens over the sheet, and the sheet closes only once something was
  // picked. Closing first unmounted the sheet's Modal in the same tick as the picker was
  // presented, and iOS refuses to present while a controller is being dismissed - so the File
  // tab just closed the sheet. Cancelling the picker also leaves the sheet open.
  const isPickingRef = useRef(false)
  const runPicker = useCallback((picker: () => Promise<PickedAttachment[]>) => {
    if (isPickingRef.current)
      return

    isPickingRef.current = true
    picker()
      .then(picked => {
        if (picked.length)
          closeThen(() => sendPicked(picked))
      })
      .catch(reason => warning('The attachment picker failed:', reason))
      .finally(() => {
        isPickingRef.current = false
      })
  }, [closeThen, sendPicked])

  const fetchLocation = useCallback(() => {
    if (!isLocationOpen.current || locationRequest.current)
      return

    const request = {}
    locationRequest.current = request
    setLocation('locating')
    const complete = (result: CurrentLocation) => {
      if (locationRequest.current === request) {
        locationRequest.current = null
        setLocation(result)
      }
    }
    void Promise.resolve().then(async () => {
      if (locationRequest.current === request)
        complete(await pickLocation())
    }).catch(() => complete({ status: 'failed' }))
  }, [pickLocation])

  const onTabPress = useCallback((tab: AttachmentTab | AttachmentMenuAction) => {
    if (typeof tab !== 'string')
      return closeThen(tab.onPress)
    if (tab === 'file')
      return runPicker(pickFile)
    if (tab === 'camera')
      return runPicker(pickCamera ?? takePhoto)
    if (tab === 'gallery' && !hasGrid && activeTab === 'gallery')
      return pickGallery && runPicker(pickGallery)
    if (tab === activeTab)
      return
    setActiveTab(tab)
    contentShift.set(TAB_CONTENT_SHIFT)
    contentShift.set(withSpring(0, TAB_CONTENT_SPRING))
    if (tab === 'location' && (location == null || (typeof location === 'object' && location.status !== 'located')))
      fetchLocation()
  }, [closeThen, runPicker, pickFile, pickCamera, pickGallery, hasGrid, activeTab, contentShift, location, fetchLocation])

  // The location tab finds the position as soon as it opens.
  useEffect(() => {
    if (visible && isMounted && activeTab === 'location' && location == null)
      fetchLocation()
  }, [visible, isMounted, activeTab, location, fetchLocation])

  const sendLocation = useCallback(() => {
    if (!isLocationOpen.current)
      return
    if (location && typeof location === 'object' && location.status === 'located') {
      const picked: PickedAttachment = { type: 'location', latitude: location.latitude, longitude: location.longitude, accuracy: location.accuracy }
      closeThen(() => sendPicked([picked]))
      return
    }
    if (location !== 'locating')
      fetchLocation()
  }, [location, closeThen, sendPicked, fetchLocation])

  const toggleAsset = useCallback((asset: GalleryAsset) => {
    const previous = draft.current.selected
    draft.current.selected = previous.some(item => item.id === asset.id)
      ? previous.filter(item => item.id !== asset.id)
      : [...previous, asset]
    setSelected(draft.current.selected)
  }, [])
  const changeCaption = useCallback((text: string) => {
    draft.current.caption = text
    setCaption(text)
  }, [])

  const sendSelection = useCallback(() => {
    const { selected: picks, caption: text } = draft.current
    if (!picks.length)
      return
    closeThen(() => {
      Promise.all(picks.map(toPickedAttachment))
        .then(attachments => sendPicked(attachments, text))
        .catch(() => {})
    })
  }, [closeThen, sendPicked])

  const keyboard = useReanimatedKeyboardAnimation()
  const fallbackKeyboard = useSharedValue(0)
  const keyboardHeight = keyboard?.height ?? fallbackKeyboard

  // Geometry.
  const spacer = Math.round(screenHeight * OPEN_FRACTION)
  const bottomArea = TABS_ROW + insets.bottom
  const fixedTop = screenHeight - bottomArea - PANEL_HEIGHT - HEADER
  const cellSize = Math.floor((screenWidth - GRID_GAP * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS)
  const buttons = extraAction ? [...tabs, extraAction] : tabs
  const tabWidth = Math.min(TAB_MAX_WIDTH, Math.floor((screenWidth - 40) / Math.max(1, buttons.length)))

  const scrollHandler = useAnimatedScrollHandler(event => {
    scrollY.set(event.contentOffset.y)
  })

  const backgroundStyle = useAnimatedStyle(() => {
    const gridTop = Math.max(0, spacer - scrollY.value)
    return { transform: [{ translateY: gridTop * gridMode.value + fixedTop * (1 - gridMode.value) }] }
  })
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: contentShift.value }] }))

  if (!isMounted)
    return null

  const backgroundHeight = renderBackground && !hasGrid ? bottomArea + PANEL_HEIGHT + HEADER : screenHeight + 100
  const sheet = (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dimStyle]} pointerEvents='none' />
      <Animated.View style={[StyleSheet.absoluteFill, sheetStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel={labels.close} />
        <Animated.View
          style={[styles.background, { height: backgroundHeight }, backgroundStyle, renderBackground && styles.customBackground]}
          pointerEvents='none'
        >
          {renderBackground?.()}
          <View style={styles.handle} />
        </Animated.View>

        {isGridShown
          ? (
            <Animated.View style={[StyleSheet.absoluteFill, contentStyle]} pointerEvents='box-none'>
              <GalleryGrid
                assets={gallery.assets}
                selected={selected}
                cellSize={cellSize}
                spacer={spacer}
                bottomArea={bottomArea}
                onScroll={scrollHandler}
                onEndReached={gallery.loadMore}
                onDismiss={dismiss}
                onToggle={toggleAsset}
                runPicker={runPicker}
                pickCamera={pickCamera}
              />
            </Animated.View>
          )
          : (
            <Animated.View style={[styles.panel, { top: fixedTop + HEADER, height: PANEL_HEIGHT }, contentStyle]}>
              <TabPanel
                activeTab={activeTab}
                location={location}
                onSendLocation={sendLocation}
                hasGrid={hasGrid}
                galleryStatus={gallery.status}
                runPicker={runPicker}
                pickGallery={pickGallery}
              />
            </Animated.View>
          )}

        <TabBar
          tabs={buttons}
          activeTab={activeTab}
          tabWidth={tabWidth}
          bottomInset={insets.bottom}
          hasSelection={selected.length > 0}
          captionShown={captionShown}
          onTabPress={onTabPress}
        />

        {selected.length > 0 && (
          <CaptionBar
            count={selected.length}
            caption={caption}
            onChangeCaption={changeCaption}
            onSend={sendSelection}
            captionShown={captionShown}
            keyboardHeight={keyboardHeight}
            bottomInset={insets.bottom}
            isDark={isDark}
          />
        )}
      </Animated.View>
    </>
  )

  if (inline)
    return <View style={[StyleSheet.absoluteFill, styles.inlineHost]} onLayout={onInlineLayout} accessibilityViewIsModal>{sheet}</View>

  return (
    <Modal transparent visible animationType='none' onRequestClose={dismiss} statusBarTranslucent>
      {sheet}
    </Modal>
  )
}
