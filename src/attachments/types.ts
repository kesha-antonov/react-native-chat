import React from 'react'

import { IMessage } from '../Models'

/**
 * The attachment menu's tabs, in their default order. Each shows only when its optional peer is
 * installed: `gallery` (`expo-media-library` for the in-sheet grid, or `expo-image-picker` for
 * the system picker), `camera` (`expo-image-picker`), `file` (`expo-document-picker`) and
 * `location` (`expo-location`).
 */
export type AttachmentTab = 'gallery' | 'camera' | 'file' | 'location'

/** An app action beside the built-in tabs. The sheet closes before onPress runs. */
export interface AttachmentMenuAction {
  label: string
  renderIcon: (props: { color: string, size: number }) => React.ReactNode
  onPress: () => void
}

/** Something the user picked in the attachment menu, before it becomes a message. */
export type PickedAttachment =
  | { type: 'image', uri: string, width?: number, height?: number, mimeType?: string, fileName?: string }
  | { type: 'video', uri: string, width?: number, height?: number, duration?: number, mimeType?: string, fileName?: string }
  | { type: 'file', uri: string, name: string, size?: number, mimeType?: string }
  | { type: 'location', latitude: number, longitude: number, accuracy?: number }

/** What a location lookup ends with: the position, or why there is none. */
export type CurrentLocation =
  | { status: 'located', latitude: number, longitude: number, accuracy?: number }
  | { status: 'denied' }
  | { status: 'failed' }

/**
 * Your own pickers for the menu's system tabs, for an app that picks with other libraries than the
 * Expo ones. Each resolves to what was picked, or an empty array when the user cancels. A tab
 * with a picker here shows even when its Expo peer is not installed. The gallery picker opens
 * from the Gallery tab when there is no in-sheet grid (`expo-media-library`).
 */
export interface AttachmentPickers {
  gallery?: () => Promise<PickedAttachment[]>
  camera?: () => Promise<PickedAttachment[]>
  file?: () => Promise<PickedAttachment[]>
  /**
   * Finds the current position, in place of `expo-location`. Called when the Location tab
   * opens and again when the user retries, not on the tap that sends: the result fills the
   * row, and `denied` / `failed` show their message there.
   */
  location?: () => Promise<CurrentLocation>
}

/** What `attachments.onPick` can return. */
export type AttachmentPickResult<TMessage extends IMessage> =
  | Partial<TMessage>[]
  | null
  | undefined
  | void

/** Props for a custom `attachments.renderAttachmentMenu`. */
export interface AttachmentMenuRenderProps {
  visible: boolean
  onClose: () => void
  /** The tabs this install can offer. */
  tabs: AttachmentTab[]
  /** Send picked attachments the way the built-in menu does (`onPick`, then `onSend`). */
  onSend: (attachments: PickedAttachment[], caption?: string) => void
}

/**
 * The built-in attachment menu (`Chat`'s `attachments` prop) behind the composer's
 * paperclip. On by default.
 */
export interface AttachmentsProps<TMessage extends IMessage = IMessage> {
  /** Show the paperclip and its menu. Default true (hidden when no tab's peer is installed). */
  isEnabled?: boolean
  /** Which tabs to offer, in order. Default: Gallery, File, Location (+ Camera without a grid). */
  tabs?: AttachmentTab[]
  /** Pickers to use instead of `expo-image-picker` and `expo-document-picker`. */
  pickers?: AttachmentPickers
  /**
   * Show the newest photos in the sheet (`expo-media-library`). Default true. `false` leaves the
   * Gallery tab to the system picker, which needs no access to the whole library: for an app that
   * does not hold Android's `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`.
   */
  isGalleryGridEnabled?: boolean
  galleryQuality?: number
  renderBackground?: () => React.ReactNode
  extraAction?: AttachmentMenuAction
  /**
   * Intercept picked attachments, e.g. to upload them first. Return the messages to send, `null`
   * to send nothing (you handle it), or nothing for the default: one message per image, video
   * and file, and one for a location, with the caption on the first.
   */
  onPick?: (
    attachments: PickedAttachment[],
    context: { caption: string }
  ) => AttachmentPickResult<TMessage> | Promise<AttachmentPickResult<TMessage>>
  /** Draw your own menu instead of the built-in sheet. */
  renderAttachmentMenu?: (props: AttachmentMenuRenderProps) => React.ReactNode
}
