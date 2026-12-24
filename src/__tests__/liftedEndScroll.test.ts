import { AnimatedList } from '../MessagesContainer'
import { leaveEndToLift } from '../MessagesContainer/liftedEndScroll'

const KEYBOARD = 300
const END = 3500

const value = (current: number) => ({ get: () => current }) as never

const setup = ({ offset = END, lift = 0, target = 0 }) => {
  const scrollTo = jest.fn()
  const scroller = { scrollTo }
  const list = { getNativeScrollRef: () => scroller } as unknown as AnimatedList
  leaveEndToLift(list, { scrollOffset: value(offset), lift: value(lift), target: value(target) })
  return { scroller, scrollTo }
}

describe('leaveEndToLift', () => {
  it('drops the list\'s animated scroll to where the keyboard is taking it', () => {
    const { scroller, scrollTo } = setup({ offset: END + 50, lift: 50, target: KEYBOARD })
    scroller.scrollTo({ y: END + KEYBOARD, animated: true })
    // A row above came out shorter than guessed.
    scroller.scrollTo({ y: END + KEYBOARD - 25, animated: true })
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('lets it go further, to a message that has just arrived', () => {
    const { scroller, scrollTo } = setup({ offset: END + 50, lift: 50, target: KEYBOARD })
    scroller.scrollTo({ y: END + KEYBOARD + 40, animated: true })
    expect(scrollTo).toHaveBeenCalledWith({ y: END + KEYBOARD + 40, animated: true })
  })

  it('lets it go elsewhere, or at once', () => {
    const { scroller, scrollTo } = setup({ offset: END + 50, lift: 50, target: KEYBOARD })
    scroller.scrollTo({ y: 1200, animated: true })
    scroller.scrollTo({ y: END + KEYBOARD, animated: false })
    expect(scrollTo).toHaveBeenCalledTimes(2)
  })

  it('leaves the list alone while nothing is on its way', () => {
    const { scroller, scrollTo } = setup({ offset: END + KEYBOARD - 25, lift: KEYBOARD, target: KEYBOARD })
    scroller.scrollTo({ y: END + KEYBOARD - 25, animated: true })
    expect(scrollTo).toHaveBeenCalledTimes(1)
  })

  it('takes a list that has nothing to scroll with as it is', () => {
    const list = { getNativeScrollRef: () => null } as unknown as AnimatedList
    expect(() => leaveEndToLift(list, { scrollOffset: value(0), lift: value(0), target: value(0) })).not.toThrow()
    expect(() => leaveEndToLift({} as AnimatedList, { scrollOffset: value(0), lift: value(0), target: value(0) })).not.toThrow()
  })
})
