import { roomForLift } from '../components/liftPlan'
import { endAfterShrink, stirBeforeClosing, INITIAL_LIFT_SCROLL, LiftScroll, planLiftScroll } from '../MessagesContainer/liftScroll'

const KEYBOARD = 294
const SEARCH = 446

/** A list 500 tall with 4000 of messages, and what the lift does to it. */
const openList = (offset: number, { contentHeight = 4000, listHeight = 500 } = {}) => {
  let state: LiftScroll = INITIAL_LIFT_SCROLL
  let now = 1000
  let lift = 0
  const list = { offset }
  return {
    list,
    wait: (ms: number) => {
      now += ms
    },
    /** Lifts the list, and tells it where it is now unless `isHeard` is false. */
    liftTo: (to: number, { isHeard = true, after = 16 } = {}) => {
      now += after
      const plan = planLiftScroll(state, { now, offset: list.offset, from: lift, to, contentHeight, listHeight })
      state = plan.state
      lift = to
      if (isHeard)
        list.offset = plan.offset
      return plan.offset
    },
  }
}

describe('scrolling the list by what the keyboard or a panel in its place lifts the chat by', () => {
  it('scrolls up by the lift and back down by as much', () => {
    const { list, liftTo, wait } = openList(1200)
    liftTo(KEYBOARD)
    expect(list.offset).toBe(1494)
    wait(1000)
    liftTo(0)
    expect(list.offset).toBe(1200)
  })

  it('comes back to the same place however the lift changed in between', () => {
    const { list, liftTo, wait } = openList(1200)
    for (const lift of [KEYBOARD, SEARCH, KEYBOARD, 0]) {
      liftTo(lift)
      expect(list.offset).toBe(1200 + lift)
      wait(1000)
    }
  })

  it('starts from where the user has scrolled to meanwhile', () => {
    const { list, liftTo, wait } = openList(1200)
    liftTo(KEYBOARD)
    wait(1000)
    list.offset = 2000
    liftTo(0)
    expect(list.offset).toBe(2000 - KEYBOARD)
  })

  it('follows a lift that changes every frame, though the list is heard of a frame or two late', () => {
    const { list, liftTo } = openList(1200)
    const sent = [40, 100, 170, 230, 270, KEYBOARD].map((lift, i, all) => {
      const offset = liftTo(lift, { isHeard: false })
      // The list has just said where it was two changes ago.
      if (i >= 2)
        list.offset = 1200 + all[i - 2]
      return offset
    })
    expect(sent).toEqual([1240, 1300, 1370, 1430, 1470, 1494])
  })

  it('keeps a correction the list makes under way', () => {
    const { list, liftTo } = openList(1200)
    liftTo(100)
    liftTo(200)
    // Rows measured above the ones on screen came out 30 taller than guessed.
    list.offset += 30
    liftTo(250)
    expect(list.offset).toBe(1200 + 30 + 250)
    liftTo(KEYBOARD)
    expect(list.offset).toBe(1200 + 30 + KEYBOARD)
  })

  it('keeps a correction at the newest message, before it is heard how tall the messages are now', () => {
    const { list, liftTo, wait } = openList(3500)
    liftTo(KEYBOARD)
    wait(1000)
    liftTo(200)
    // The list has scrolled by what the rows are taller, the new height comes some frames later.
    list.offset += 30
    liftTo(100)
    expect(list.offset).toBe(3530 + 100)
    liftTo(0)
    expect(list.offset).toBe(3530)
  })

  it('stops at the end of the messages and at their start', () => {
    const newest = openList(3500)
    newest.liftTo(KEYBOARD)
    expect(newest.list.offset).toBe(3500 + KEYBOARD)
    newest.wait(1000)
    // Pulled past the end when the keyboard goes.
    newest.list.offset = 3500 + KEYBOARD + 40
    newest.liftTo(0)
    expect(newest.list.offset).toBe(3500)

    const oldest = openList(0)
    oldest.liftTo(KEYBOARD)
    oldest.wait(1000)
    oldest.list.offset = 100
    oldest.liftTo(0)
    expect(oldest.list.offset).toBe(0)
  })

  it('lifts a conversation shorter than the list', () => {
    const { list, liftTo, wait } = openList(0, { contentHeight: 180, listHeight: 180 })
    liftTo(KEYBOARD)
    expect(list.offset).toBe(KEYBOARD)
    wait(1000)
    liftTo(0)
    expect(list.offset).toBe(0)
  })
})

describe('a lifted list as the keyboard is about to go', () => {
  const PIXEL = 0.5

  it('is scrolled by a pixel, and comes down with the composer from where it was', () => {
    const stir = stirBeforeClosing({ now: 5000, offset: 3500 + KEYBOARD, lift: KEYBOARD, pixel: PIXEL })
    expect(stir?.offset).toBe(3500 + KEYBOARD - PIXEL)
    // Heard of or not by then, the pixel is the plan's own doing.
    for (const offset of [3500 + KEYBOARD, 3500 + KEYBOARD - PIXEL])
      expect(planLiftScroll(stir!.state, {
        now: 5016, offset, from: KEYBOARD, to: 200, contentHeight: 4000, listHeight: 500,
      }).offset).toBe(3700)
  })

  it('is left alone while nothing lifts it: a scroll then has the engine measure rows as the keyboard comes', () => {
    expect(stirBeforeClosing({ now: 5000, offset: 3500, lift: 0, pixel: PIXEL })).toBeNull()
  })

  it('is left alone at its very start', () => {
    expect(stirBeforeClosing({ now: 5000, offset: 0, lift: KEYBOARD, pixel: PIXEL })).toBeNull()
  })
})

describe('rows that come out shorter than guessed while the list is at its end', () => {
  const shrink = (offset: number, { before = 4000, after = 3970, room = 0 } = {}) =>
    endAfterShrink({ before, after, offset, listHeight: 500, room })

  it('puts the list back at the end once it has gone back by twice as much', () => {
    expect(shrink(3440)).toBe(3470)
    expect(shrink(3440 + KEYBOARD, { room: KEYBOARD })).toBe(3470 + KEYBOARD)
  })

  it('leaves alone a list that is there, or that is somewhere else', () => {
    expect(shrink(3470)).toBeNull()
    expect(shrink(3400)).toBeNull()
    expect(shrink(1200)).toBeNull()
  })

  it('leaves it alone as the messages grow, or for less than can be seen', () => {
    expect(shrink(3560, { after: 4030 })).toBeNull()
    expect(shrink(3499, { after: 3999.5 })).toBeNull()
  })
})

describe('the room the list keeps at its end for what covers it', () => {
  it('is there before the list is lifted into it, and until it has come back down', () => {
    let room = 0
    const move = (lift: number, target: number) => {
      room = roomForLift({ room, lift, target })
      return room
    }
    expect([0, 100, 250, KEYBOARD].map(lift => move(lift, KEYBOARD))).toEqual([294, 294, 294, 294])
    expect([KEYBOARD, 200, 50, 0].map(lift => move(lift, 0))).toEqual([294, 294, 294, 0])
  })

  it('stays as it was while a finger drags the keyboard down, until the keyboard has gone', () => {
    const drag = (lift: number) => roomForLift({ room: KEYBOARD, lift, target: KEYBOARD })
    expect([250, 120, 30].map(drag)).toEqual([294, 294, 294])
    expect(roomForLift({ room: KEYBOARD, lift: 0, target: 0 })).toBe(0)
  })

  it('grows with a keyboard that a finger pulls up', () => {
    let room = 0
    const rooms = [80, 200, 260].map(lift => (room = roomForLift({ room, lift, target: 0 })))
    expect(rooms).toEqual([80, 200, 260])
  })

  it('goes from the search over the keyboard down to the panel', () => {
    expect(roomForLift({ room: SEARCH, lift: 400, target: KEYBOARD })).toBe(SEARCH)
    expect(roomForLift({ room: SEARCH, lift: KEYBOARD, target: KEYBOARD })).toBe(KEYBOARD)
  })
})
