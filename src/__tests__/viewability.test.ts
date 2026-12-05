import { renderHook } from '@testing-library/react-native'

import { useViewabilityPairs } from '../MessagesContainer/viewability'

it('gives the chat and consumer viewability configs separate ids', async () => {
  const namedConfig = { id: 'chat-viewability-0', itemVisiblePercentThreshold: 50 }
  const { result } = await renderHook(() => useViewabilityPairs({
    viewabilityConfigCallbackPairs: [
      { viewabilityConfig: namedConfig },
      { viewabilityConfig: { minimumViewTime: 100 } },
      { viewabilityConfig: { minimumViewTime: 200 } },
    ],
  }, jest.fn()))

  const configs = result.current.map(pair => pair.viewabilityConfig)
  const ids = configs.map(config => config.id)
  expect(ids).not.toContain(undefined)
  expect(new Set(ids).size).toBe(4)
  expect(configs[1]).toBe(namedConfig)
  expect(configs[2].minimumViewTime).toBe(100)
  expect(configs[3].minimumViewTime).toBe(200)
})
