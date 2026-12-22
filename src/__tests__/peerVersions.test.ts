describe('gesture-handler version', () => {
  afterEach(() => {
    jest.dontMock('react-native-gesture-handler')
    jest.resetModules()
    jest.restoreAllMocks()
  })

  it('says what is wrong when gesture-handler 2 is installed', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    jest.resetModules()
    jest.doMock('react-native-gesture-handler', () => ({ Gesture: {} }))
    require('../peerVersions')
    expect(log.mock.calls.flat().join(' ')).toContain('react-native-gesture-handler 3 or newer is required')
  })

  it('is quiet with gesture-handler 3', () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    jest.resetModules()
    jest.doMock('react-native-gesture-handler', () => ({ usePanGesture: () => {} }))
    require('../peerVersions')
    expect(log).not.toHaveBeenCalled()
  })
})
