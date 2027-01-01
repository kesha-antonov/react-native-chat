import { useChatContext } from '../ChatContext'
import { isAppRTL } from '../rtl'

/** Whether the chat reads right-to-left (outside `Chat`: whether the app does). */
export function useIsRTL (): boolean {
  const { getIsRTL } = useChatContext()
  return getIsRTL?.() ?? isAppRTL()
}
