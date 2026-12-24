import { framePlace, headerShift, holdShift, isFrameBusy, neededHeight, OPENING_MS, planFrameHeight, planHold, planOpeningChange, shouldKeepTallFrame } from '../MessagesContainer/listFrameHold'

const base = { scroll: 1000, contentHeight: 3000, lift: 0, isAndroid: false }

// #37: the list's frame is pinned to the bottom of its space and changes height on its own, with
// a move that undoes the change until the list has scrolled by as much.
describe('planHold', () => {
  it('scrolls a shorter frame on by as much as it shrank', () => {
    expect(planHold({ ...base, space: 504, frameHeight: 600 })).toEqual({ until: 1096, distance: 96 })
  })

  it('scrolls a taller frame back by as much as it grew', () => {
    expect(planHold({ ...base, space: 696, frameHeight: 600 })).toEqual({ until: 904, distance: -96 })
  })

  it('stops at the top of the conversation', () => {
    expect(planHold({ ...base, scroll: 40, space: 696, frameHeight: 600 })).toEqual({ until: 0, distance: -40 })
  })

  it('reaches the new end of a shorter frame at the newest message', () => {
    // 3000 of content in a frame of 600 ends at 2400; in one of 504, at 2496.
    expect(planHold({ ...base, scroll: 2400, space: 504, frameHeight: 600 })).toEqual({ until: 2496, distance: 96 })
  })

  it('scrolls a shorter frame by the full change even when the content height is stale', () => {
    // #37 at 120 Hz on Android: the content height read 76 short while the keyboard padding went
    // away, and a scroll capped at that end left the newest messages behind the input.
    expect(planHold({ ...base, scroll: 2432, contentHeight: 3110, space: 583, frameHeight: 679 })).toEqual({ until: 2528, distance: 96 })
  })

  it('counts the keyboard lift into how far the list scrolls', () => {
    expect(planHold({ ...base, scroll: 2700, lift: 300, space: 504, frameHeight: 600 })).toEqual({ until: 2796, distance: 96 })
  })

  it('leaves a conversation shorter than the list alone', () => {
    expect(planHold({ ...base, scroll: 0, contentHeight: 400, space: 504, frameHeight: 600 }).distance).toBe(0)
    expect(planHold({ ...base, scroll: 0, contentHeight: 400, space: 696, frameHeight: 600 }).distance).toBe(0)
  })

  it('scrolls by the change before the content height is known', () => {
    expect(planHold({ ...base, contentHeight: 0, space: 504, frameHeight: 600 })).toEqual({ until: 1096, distance: 96 })
  })

  it('takes off what Android pulls back itself when a list at its end grows', () => {
    // At the end (2400), a frame 96 taller ends at 2304: Android moves the list there with the layout.
    expect(planHold({ ...base, isAndroid: true, scroll: 2400, space: 696, frameHeight: 600 })).toEqual({ until: 2304, distance: 0 })
    // 40 short of the end, it pulls back 56 of the 96.
    expect(planHold({ ...base, isAndroid: true, scroll: 2360, space: 696, frameHeight: 600 })).toEqual({ until: 2264, distance: -40 })
    // iOS leaves the offset where it was.
    expect(planHold({ ...base, scroll: 2400, space: 696, frameHeight: 600 })).toEqual({ until: 2304, distance: -96 })
  })

  // What a chat is raised by beyond the composer (`planListLift`) goes into the list's offset.
  it('takes up what the list is raised by beyond the composer', () => {
    // One that fits the screen without the keyboard only, scrolled up as that closed.
    const between = { ...base, contentHeight: 650, space: 650, frameHeight: 372 }
    expect(planHold({ ...between, scroll: 100, extra: 178 })).toEqual({ until: 0, distance: -100 })
    expect(planHold({ ...between, scroll: 0, extra: 278 })).toEqual({ until: 0, distance: 0 })
    // A long one, left where a finger had it.
    const long = { ...base, contentHeight: 2000, space: 666 }
    expect(planHold({ ...long, scroll: 1128, frameHeight: 372, extra: 294 })).toEqual({ until: 1128, distance: 0 })
    expect(planHold({ ...long, scroll: 900, frameHeight: 666, extra: 234 })).toEqual({ until: 1134, distance: 234 })
  })

  it('ignores a change that is only rounding', () => {
    expect(planHold({ ...base, space: 600.3, frameHeight: 600 }).distance).toBe(0)
  })
})

describe('holdShift', () => {
  it('holds a shorter frame up by what is left to scroll', () => {
    expect(holdShift(96, 1096, 1000)).toBe(-96)
    expect(holdShift(96, 1096, 1040)).toBe(-56)
  })

  it('lets go once the list is there, or past it', () => {
    expect(holdShift(96, 1096, 1096)).toBe(0)
    expect(holdShift(96, 1096, 1120)).toBe(0)
  })

  it('never holds by more than the frame changed, when the list scrolls away', () => {
    expect(holdShift(96, 1096, 900)).toBe(-96)
  })

  it('holds a taller frame down by what is left to scroll', () => {
    expect(holdShift(-96, 904, 1000)).toBe(96)
    expect(holdShift(-96, 904, 940)).toBe(36)
    expect(holdShift(-96, 904, 904)).toBe(0)
    expect(holdShift(-96, 904, 1100)).toBe(96)
  })
})

describe('shouldKeepTallFrame', () => {
  const change = { space: 504, frameHeight: 600, contentHeight: 3000, lift: 0 }

  it('keeps a shorter frame tall at the newest message and scrolled up', () => {
    // 3000 of content in a frame of 600 ends at 2400.
    expect(shouldKeepTallFrame({ ...change, scroll: 2400 })).toBe(true)
    expect(shouldKeepTallFrame({ ...change, scroll: 1000 })).toBe(true)
    // A content height read short does not change it.
    expect(shouldKeepTallFrame({ ...change, scroll: 2400, contentHeight: 2924 })).toBe(true)
  })

  it('shrinks the frame at the top of the conversation, where the clip would hide the first rows', () => {
    expect(shouldKeepTallFrame({ ...change, scroll: 40 })).toBe(false)
    expect(shouldKeepTallFrame({ ...change, scroll: 96 })).toBe(true)
  })

  it('shrinks the frame of a conversation shorter than the list', () => {
    expect(shouldKeepTallFrame({ ...change, scroll: 0, contentHeight: 400 })).toBe(false)
  })

  it('never keeps a frame that grows, or before the content is known', () => {
    expect(shouldKeepTallFrame({ ...change, space: 700, scroll: 2400 })).toBe(false)
    expect(shouldKeepTallFrame({ ...change, scroll: 2400, contentHeight: 0 })).toBe(false)
  })
})

// A navigation header laid out some 130 ms after the chat takes its height off the top of it.
describe('planOpeningChange', () => {
  const header = { sinceOpened: 135, space: 666, frameHeight: 782, contentHeight: 3000, lift: 0, isAndroid: false }

  it('holds the bottom rows of a chat that opened at its newest message', () => {
    // 3000 of content in a frame of 782 ends at 2218.
    expect(planOpeningChange({ ...header, scroll: 2218 })).toBe('hold')
    // A conversation shorter than the frame is at its end without scrolling.
    expect(planOpeningChange({ ...header, scroll: 0, contentHeight: 700 })).toBe('hold')
  })

  it('lets a chat that opened at a row follow its top edge down', () => {
    // At the unread separator: it belongs under the header, not behind it.
    expect(planOpeningChange({ ...header, scroll: 1400 })).toBe('follow')
  })

  it('lets a list that has not laid its content out follow', () => {
    expect(planOpeningChange({ ...header, scroll: 0, contentHeight: 0 })).toBe('follow')
    // The content is known and the list has yet to scroll to its end.
    expect(planOpeningChange({ ...header, scroll: 0 })).toBe('follow')
  })

  it('counts the keyboard lift into where the list ends', () => {
    expect(planOpeningChange({ ...header, scroll: 2218, lift: 300 })).toBe('follow')
    expect(planOpeningChange({ ...header, scroll: 2518, lift: 300 })).toBe('hold')
  })

  it('keeps to the usual rules for a list at its end on Android, and still lets one at a row follow', () => {
    // #37: a scroll made for a list at its end races the list's own on Android.
    expect(planOpeningChange({ ...header, isAndroid: true, scroll: 2218 })).toBe('usual')
    expect(planOpeningChange({ ...header, isAndroid: true, scroll: 2518, lift: 300 })).toBe('usual')
    expect(planOpeningChange({ ...header, isAndroid: true, scroll: 1400 })).toBe('follow')
    expect(planOpeningChange({ ...header, isAndroid: true, scroll: 0, contentHeight: 0 })).toBe('follow')
  })

  it('leaves a later change, and a space that grows, to the usual rules', () => {
    expect(planOpeningChange({ ...header, sinceOpened: OPENING_MS, scroll: 2218 })).toBe('usual')
    expect(planOpeningChange({ ...header, sinceOpened: OPENING_MS, scroll: 1400 })).toBe('usual')
    expect(planOpeningChange({ ...header, space: 800, scroll: 2218 })).toBe('usual')
  })
})

// A conversation shorter than its list stands at the bottom on a spacer the list can only size once
// it has been laid out: in a frame that grew by 60, the rows stood 60 too high for a frame.
describe('planFrameHeight', () => {
  it('leaves a frame its rows fit as it is, whichever way the space changes', () => {
    expect(planFrameHeight({ space: 660, frameHeight: 600, needed: 400 })).toBe(600)
    expect(planFrameHeight({ space: 600, frameHeight: 660, needed: 400 })).toBe(660)
    expect(planFrameHeight({ space: 600, frameHeight: 660, needed: 600 })).toBe(660)
  })

  it('grows no further than its rows need', () => {
    expect(planFrameHeight({ space: 660, frameHeight: 600, needed: 640 })).toBe(640)
  })

  it('takes all of the space for rows that do not fit it', () => {
    expect(planFrameHeight({ space: 660, frameHeight: 600, needed: 3000 })).toBe(660)
    expect(planFrameHeight({ space: 600, frameHeight: 660, needed: 3000 })).toBe(600)
    expect(planFrameHeight({ space: 600, frameHeight: 660, needed: 640 })).toBe(600)
  })

  it('takes all of the space when it is not known what the rows need', () => {
    expect(planFrameHeight({ space: 660, frameHeight: 600, needed: Infinity })).toBe(660)
    expect(planFrameHeight({ space: 600, frameHeight: 660, needed: Infinity })).toBe(600)
  })

  // "Load earlier" is at the very top of the list, and a frame kept tall would have it clipped.
})

describe('framePlace', () => {
  const chat = { frameHeight: 666, available: 666, up: 0, isFromTop: false }

  it('stands the frame on the bottom of the space', () => {
    expect(framePlace(chat)).toEqual({ top: 'auto', bottom: 0, height: 666 })
    expect(framePlace({ ...chat, up: 294 })).toEqual({ top: 'auto', bottom: 294, height: 666 })
  })

  // Under a keyboard that is up already, the rows are where they belong before anything is measured.
  it('makes it as tall as the space before it has a height of its own', () => {
    expect(framePlace({ ...chat, frameHeight: 0, available: 0, up: 294 })).toEqual({ top: 'auto', bottom: 294, height: '100%' })
  })

  it('gives an empty list, or one whose rows start at its top, what the composer leaves of the space', () => {
    const place = { top: 0, bottom: 294, height: 'auto' }
    expect(framePlace({ ...chat, frameHeight: 0, available: 0, up: 294, isFromTop: true })).toEqual(place)
    expect(framePlace({ ...chat, frameHeight: 0, up: 294, isFromTop: true })).toEqual(place)
    // The first message has come in, and the frame is about to get its height.
    expect(framePlace({ ...chat, frameHeight: 0, up: 294 })).toEqual(place)
  })
})

describe('neededHeight', () => {
  const list = { rows: 400, header: 0, footer: 20, padding: 10, lift: 0 }

  it('adds up what stands in the list', () => {
    expect(neededHeight(list)).toBe(430)
    expect(neededHeight({ ...list, header: 44 })).toBe(474)
  })

  it('is unknown before the rows are measured', () => {
    expect(neededHeight({ ...list, rows: 0 })).toBe(Infinity)
  })
})

describe('isFrameBusy', () => {
  const calm = {
    now: 10_000,
    isLiftUnderWay: false,
    liftChangedAt: 0,
    scrollChangedAt: 0,
    neededChangedAt: 0,
    openingChangeAt: 0,
    isForRows: false,
  }

  it('waits for the keyboard, for the list, and for what scrolls after them', () => {
    expect(isFrameBusy(calm)).toBe(false)
    expect(isFrameBusy({ ...calm, isLiftUnderWay: true })).toBe(true)
    expect(isFrameBusy({ ...calm, liftChangedAt: 9_800 })).toBe(true)
    expect(isFrameBusy({ ...calm, scrollChangedAt: 9_800 })).toBe(true)
    expect(isFrameBusy({ ...calm, liftChangedAt: 9_700, scrollChangedAt: 9_700 })).toBe(false)
  })

  // A reply coming in would have it grow line by line.
  it('waits for the rows when it is their height it takes', () => {
    expect(isFrameBusy({ ...calm, neededChangedAt: 9_800, isForRows: true })).toBe(true)
    expect(isFrameBusy({ ...calm, neededChangedAt: 9_800 })).toBe(false)
  })

  // React is still putting the chat together, and holds back the change that lets the rows go once
  // the list has scrolled: they stood a navigation header too high until then.
  it('waits for a chat that is opening', () => {
    expect(isFrameBusy({ ...calm, openingChangeAt: 9_800 })).toBe(true)
    expect(isFrameBusy({ ...calm, openingChangeAt: 9_700 })).toBe(false)
  })
})

// "Load earlier" is at the very top of the list, above the blank space of a short conversation. With the
// frame moved up by the keyboard it went out of sight, came back in once the frame had got shorter for
// it, and stood in the middle of the screen after the keyboard had gone.
describe('the header of a list with blank space under it', () => {
  it('stays at the top of what is on screen while the frame goes up', () => {
    expect(headerShift({ frameTop: -100, frameHeight: 666, needed: 174 })).toBe(100)
    expect(headerShift({ frameTop: -294, frameHeight: 666, needed: 174 })).toBe(294)
  })

  it('goes out of sight with the first row once that gets to it', () => {
    expect(headerShift({ frameTop: -294, frameHeight: 666, needed: 430 })).toBe(236)
  })

  it('is where the list has it otherwise', () => {
    expect(headerShift({ frameTop: 0, frameHeight: 666, needed: 174 })).toBe(0)
    expect(headerShift({ frameTop: 236, frameHeight: 430, needed: 430 })).toBe(0)
    expect(headerShift({ frameTop: -60, frameHeight: 666, needed: 2000 })).toBe(0)
    expect(headerShift({ frameTop: -294, frameHeight: 666, needed: Infinity })).toBe(0)
  })
})
