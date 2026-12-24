import { isSearchOver, panelLift, SEARCH_MODE_HEIGHT } from '../components/liftPlan'

const PANEL = 294

describe('the lift the emoji panel asks for', () => {
  it('is its own height, as far as it is open', () => {
    expect([0, 0.5, 1].map(open => panelLift({ open, height: PANEL, isSearching: false, keyboard: 0 })))
      .toEqual([0, 147, 294])
    // A keyboard on its way in the panel's place changes nothing about it.
    expect(panelLift({ open: 1, height: PANEL, isSearching: false, keyboard: 200 })).toBe(PANEL)
  })

  it('stays the panel\'s while the search waits for the keyboard, then puts its rows above it', () => {
    const lifts = [0, 100, 200, 294].map(keyboard => panelLift({ open: 1, height: PANEL, isSearching: true, keyboard }))
    expect(lifts).toEqual([PANEL, PANEL, 200 + SEARCH_MODE_HEIGHT, 294 + SEARCH_MODE_HEIGHT])
  })

  it('comes down to the panel again as the keyboard leaves the search', () => {
    const lifts = [294, 200, 100, 0].map(keyboard => panelLift({ open: 1, height: PANEL, isSearching: true, keyboard }))
    expect(lifts).toEqual([294 + SEARCH_MODE_HEIGHT, 200 + SEARCH_MODE_HEIGHT, PANEL, PANEL])
  })

  it('comes down to the keyboard in even steps when the search makes way for the message field', () => {
    const lifts = [1, 0.75, 0.5, 0.25, 0].map(open => panelLift({ open, height: PANEL, isSearching: true, keyboard: 294 }))
    expect(lifts).toEqual([1, 0.75, 0.5, 0.25].map(open => 294 + SEARCH_MODE_HEIGHT * open).concat(0))
  })
})

describe('the rows of a search that has ended', () => {
  it('stay on top of the keyboard until it is down', () => {
    expect(isSearchOver({ open: 1, progress: 0.4, isKeyboardMoving: true })).toBe(false)
    expect(isSearchOver({ open: 1, progress: 0, isKeyboardMoving: false })).toBe(true)
  })

  // iOS says where the keyboard is on its way to, and the chat may be going along with it.
  it('do not take a keyboard that sets out for one that is down', () => {
    expect(isSearchOver({ open: 1, progress: 0, isKeyboardMoving: true })).toBe(false)
  })

  it('are gone with the panel', () => {
    expect(isSearchOver({ open: 0, progress: 1, isKeyboardMoving: false })).toBe(true)
  })
})
