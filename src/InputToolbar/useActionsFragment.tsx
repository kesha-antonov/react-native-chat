import React, { useCallback, useMemo } from 'react'

import { Actions } from '../Actions'
import { AttachmentButton, resolveAttachments } from '../attachments/AttachmentButton'
import { getAttachmentTabs } from '../attachments/buildMessages'
import { AttachmentTab } from '../attachments/types'
import { IMessage } from '../Models'
import { renderComponentOrElement } from '../utils'
import { InputToolbarProps, OnSend } from './types'

/**
 * What `renderActions` draws. Called here rather than from a component of its own, as the field
 * gives up the slot when it draws nothing, and on every render, as it may be a component whose
 * hooks run as the toolbar's (see `useAccessoryFragment`).
 */
function useCustomActions<TMessage extends IMessage> ({
  renderActions,
  onPressActionButton,
  actions,
  actionSheetOptionTintColor,
  icon,
  wrapperStyle,
  containerStyle,
}: InputToolbarProps<TMessage>) {
  'use no memo'
  if (!renderActions)
    return null

  return renderComponentOrElement(renderActions, {
    onPressActionButton,
    actions,
    actionSheetOptionTintColor,
    icon,
    wrapperStyle,
    containerStyle,
  })
}

/** The control behind the paperclip: custom actions, the legacy sheet, or the attachment menu. */
export function useActionsFragment<TMessage extends IMessage> (
  props: InputToolbarProps<TMessage>,
  closeEmoji: () => void
) {
  const {
    renderActions,
    onPressActionButton,
    actions,
    actionSheetOptionTintColor,
    icon,
    wrapperStyle,
    containerStyle,
  } = props

  // The built-in attachment menu, behind the paperclip when no legacy `actions` are given.
  const attachmentsProp = props.attachments
  const attachmentsConfig = useMemo(() => resolveAttachments<TMessage>(attachmentsProp), [attachmentsProp])
  const requestedTabs = attachmentsConfig?.tabs
  const hasAttachments = !!attachmentsConfig
  // Keyed by the tab list, not its identity: an inline array would rebuild the menu every render.
  const requestedTabsId = requestedTabs?.join(',')
  // Which tabs have the app's own picker, as a key for the same reason.
  const pickers = attachmentsConfig?.pickers
  const customPickersId = (['gallery', 'camera', 'file', 'location'] as const).filter(tab => !!pickers?.[tab]).join(',')
  const isGalleryGridEnabled = attachmentsConfig?.isGalleryGridEnabled !== false
  const attachmentTabs = useMemo(() => {
    if (!hasAttachments)
      return []
    const custom = Object.fromEntries(customPickersId.split(',').filter(Boolean).map(tab => [tab, true]))
    return getAttachmentTabs(requestedTabsId === undefined
      ? undefined
      : requestedTabsId.split(',').filter(Boolean) as AttachmentTab[], custom, isGalleryGridEnabled)
  }, [hasAttachments, requestedTabsId, customPickersId, isGalleryGridEnabled])
  const onSendProp = (props as { onSend?: OnSend<TMessage> }).onSend
  const onSendForAttachments = useCallback((messages: Partial<TMessage>[], shouldReset: boolean) => {
    onSendProp?.(messages, shouldReset)
  }, [onSendProp])

  const customActions = useCustomActions(props)
  const builtInActions = useMemo(() => {
    const actionsProps = {
      onPressActionButton,
      actions,
      actionSheetOptionTintColor,
      icon,
      wrapperStyle,
      containerStyle,
    }

    if (onPressActionButton || actions?.length)
      return <Actions {...actionsProps} />

    if (attachmentsConfig && attachmentTabs.length > 0)
      return (
        <AttachmentButton<TMessage>
          tabs={attachmentTabs}
          config={attachmentsConfig}
          onSend={onSendForAttachments}
          onOpen={closeEmoji}
          icon={icon}
          wrapperStyle={wrapperStyle}
        />
      )

    return null
  }, [
    onPressActionButton,
    actions,
    actionSheetOptionTintColor,
    icon,
    wrapperStyle,
    containerStyle,
    attachmentsConfig,
    attachmentTabs,
    onSendForAttachments,
    closeEmoji,
  ])

  return renderActions ? customActions : builtInActions
}
