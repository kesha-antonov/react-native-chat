import { contentPadding } from '../MessagesContainer/useNeededHeight'

// What the list counts into the height of its content, and so into what its rows need.
describe('contentPadding', () => {
  it('adds the padding at both ends', () => {
    expect(contentPadding({ paddingBottom: 10 })).toBe(10)
    expect(contentPadding([{ paddingBottom: 10 }, { paddingTop: 4 }])).toBe(14)
    expect(contentPadding([{ paddingBottom: 10 }, { paddingVertical: 6 }])).toBe(16)
    expect(contentPadding([{ paddingBottom: 10 }, { padding: 8 }])).toBe(18)
    expect(contentPadding({ padding: 8, paddingVertical: 6 })).toBe(12)
  })

  it('is none without a style', () => {
    expect(contentPadding(undefined)).toBe(0)
    expect(contentPadding({ backgroundColor: 'red' })).toBe(0)
  })

  it('is unknown for a share of the width', () => {
    expect(contentPadding({ paddingTop: '5%' })).toBe(Infinity)
  })
})
