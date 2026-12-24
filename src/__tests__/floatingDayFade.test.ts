import { floatingDayFade } from '../MessagesContainer/components/dayLayout'

// The floating date stands in for the one that has scrolled away. A conversation that fits has none:
// pulled down, its first date faded out under the finger and showed at the top of the list instead.
describe('the floating date', () => {
  it('fades with the scroll in a conversation longer than the list', () => {
    expect(floatingDayFade(0, 900, 640)).toBe(0)
    expect(floatingDayFade(0.4, 900, 640)).toBe(0.4)
    expect(floatingDayFade(1, 641, 640)).toBe(1)
  })

  it('stays away while every message is in sight', () => {
    expect(floatingDayFade(1, 200, 640)).toBe(0)
    expect(floatingDayFade(1, 640, 640)).toBe(0)
  })

  it('shows when it is not known how much the messages need', () => {
    expect(floatingDayFade(1, Infinity, 640)).toBe(1)
  })
})
