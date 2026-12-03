import { holdShift, planHold, shouldKeepTallFrame } from '../MessagesContainer/listFrameHold'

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
