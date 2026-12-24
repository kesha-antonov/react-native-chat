import { I18nManager } from 'react-native'

import { useChatContext } from '../ChatContext'

/** Whether the chat reads right-to-left (outside `Chat`: whether the app does). */
export function useIsRTL (): boolean {
  const { getIsRTL } = useChatContext()
  return getIsRTL?.() ?? I18nManager.isRTL
}
