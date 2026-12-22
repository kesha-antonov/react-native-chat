const listStyle = (os: string) => {
  let style: Record<string, unknown> = {}
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os }, StyleSheet: { create: (styles: object) => styles, absoluteFill: {} } }))
    style = require('../MessagesContainer/styles').default.list
  })
  return style
}

it('leaves the list scrollable in a browser, where a visible overflow turns scrolling off', () => {
  expect(listStyle('web')).toEqual({ flex: 1 })
  expect(listStyle('ios')).toEqual({ flex: 1, overflow: 'visible' })
})
