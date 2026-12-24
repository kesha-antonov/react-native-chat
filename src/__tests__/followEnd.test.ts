import { followEnd, FollowState, INITIAL_FOLLOW } from '../MessagesContainer/followEnd'

const FRAME_MS = 1000 / 60
const LINE = 20

/**
 * The list as its engine and the platform scroll it: content that grows at the end is followed with
 * one animated scroll of 280 ms, set out two frames later, to where the end is by then. Growth
 * during that scroll does not change where it goes, and only half a second after it has stopped
 * does the engine look again.
 */
class FakeList {
  now = 0
  offset = 1000
  end = 1000
  isFollowing = true
  slide: { from: number, to: number, startedAt: number } | null = null
  slideDueAt: number | null = null
  isSlideDone = true
  state: FollowState = INITIAL_FOLLOW

  grow (by: number) {
    this.end += by
    if (this.isSlideDone && this.slideDueAt == null)
      this.slideDueAt = this.now + 2 * FRAME_MS
  }

  /** The engine's own scroll to the end, from the button or after a send. */
  scrollToEnd (to = this.end) {
    this.isFollowing = true
    this.isSlideDone = false
    this.slide = { from: this.offset, to, startedAt: this.now }
  }

  frame () {
    this.now += FRAME_MS
    if (this.slideDueAt != null && this.now >= this.slideDueAt) {
      this.slideDueAt = null
      this.scrollToEnd()
    }
    if (this.slide) {
      const progress = Math.min(1, (this.now - this.slide.startedAt) / 280)
      this.offset = this.slide.from + (this.slide.to - this.slide.from) * (1 - Math.cos(Math.PI * progress)) / 2
      if (progress === 1)
        this.slide = null
    }
    const { state, scrollTo } = followEnd(this.state, {
      now: this.now,
      offset: this.offset,
      end: this.end,
      isFollowing: this.isFollowing,
      isHeldOff: false,
      reach: 70,
    })
    this.state = state
    if (scrollTo != null) {
      // A scroll made without an animation ends the one that runs, as on iOS.
      this.slide = null
      this.offset = scrollTo
    }
    if (!this.slide && Math.abs(this.end - this.offset) <= 1)
      this.isSlideDone = true
  }

  /** Runs for `ms` and returns the longest the list stood still away from its end, and the furthest it was from it. */
  run (ms: number, onFrame?: (elapsed: number) => void) {
    const from = this.now
    let standing = 0
    let longestStand = 0
    let furthest = 0
    let isBackwards = false
    while (this.now - from < ms) {
      onFrame?.(this.now - from)
      const before = this.offset
      this.frame()
      isBackwards ||= this.offset < before - 0.01
      standing = Math.abs(this.offset - before) < 0.01 && this.end - this.offset > 1 ? standing + FRAME_MS : 0
      longestStand = Math.max(longestStand, standing)
      furthest = Math.max(furthest, this.end - this.offset)
    }
    return { longestStand, furthest, isBackwards }
  }
}

describe('followEnd', () => {
  it('keeps up with a reply that grows by a line every 120 ms', () => {
    const list = new FakeList()
    let lines = 0
    const start = list.run(600, elapsed => {
      if (elapsed >= lines * 120) {
        lines += 1
        list.grow(LINE)
      }
    })
    expect(start.longestStand).toBeLessThan(80)
    // Under way, the newest line is never more than a line or so below the edge.
    const steady = list.run(3000, elapsed => {
      if (600 + elapsed >= lines * 120) {
        lines += 1
        list.grow(LINE)
      }
    })
    expect(steady.longestStand).toBeLessThan(FRAME_MS)
    expect(steady.furthest).toBeLessThan(2 * LINE)
    expect(steady.isBackwards).toBe(false)
    list.run(600)
    expect(list.offset).toBe(list.end)
  })

  it('finishes a scroll to the end that the end moved away from', () => {
    const list = new FakeList()
    list.offset = 100
    list.isFollowing = false
    list.run(500)
    // A message sent from up in the history: its row turns out taller than the list guessed.
    list.scrollToEnd()
    list.run(50)
    list.end += 60
    const { longestStand } = list.run(800)
    expect(longestStand).toBeLessThan(60)
    expect(list.offset).toBe(list.end)
  })

  it('steps in when the end moved just as the list got there and it did not notice', () => {
    const list = new FakeList()
    list.run(200)
    list.isSlideDone = false
    list.end += LINE
    const { longestStand } = list.run(600)
    expect(longestStand).toBeLessThan(150)
    expect(list.offset).toBe(list.end)
  })

  it('leaves a message arriving at the end to the list', () => {
    const list = new FakeList()
    list.run(200)
    list.grow(60)
    const seen: boolean[] = []
    list.run(800, () => seen.push(list.state.isRunning))
    expect(seen).not.toContain(true)
    expect(list.offset).toBe(list.end)
  })

  it('leaves the list where the user has scrolled it to', () => {
    const list = new FakeList()
    list.run(200)
    // Dragged up a little, which ends the following; near the end the list takes it up again once
    // the list is still, and stays where it is until something new comes.
    list.isFollowing = false
    list.offset -= 25
    list.frame()
    list.offset -= 25
    list.frame()
    list.isFollowing = true
    list.run(1000)
    expect(list.offset).toBe(950)
  })

  it('lets go as soon as someone else moves the list', () => {
    const list = new FakeList()
    list.offset = 900
    list.scrollToEnd()
    list.end += 200
    list.run(400)
    expect(list.state.isRunning).toBe(true)
    list.offset -= 40
    list.frame()
    expect(list.state.isRunning).toBe(false)
  })

  it('does not chase an end the list cannot reach', () => {
    const list = new FakeList()
    list.offset = 900
    list.scrollToEnd()
    list.end += 60
    // The scroll view stops 10 short of where the sum says its end is.
    const max = list.end - 10
    let runs = 0
    let wasRunning = false
    list.run(3000, () => {
      list.offset = Math.min(list.offset, max)
      if (list.state.isRunning && !wasRunning)
        runs += 1
      wasRunning = list.state.isRunning
    })
    expect(runs).toBeLessThan(3)
    expect(list.state.isRunning).toBe(false)
  })

  it('waits for the keyboard and picks up where the list was after it', () => {
    const look = { now: 0, offset: 500, end: 600, isFollowing: true, isHeldOff: false, reach: 70 }
    let state = followEnd(INITIAL_FOLLOW, look).state
    state = followEnd(state, { ...look, now: 16, offset: 520 }).state
    const during = followEnd(state, { ...look, now: 400, offset: 520, isHeldOff: true })
    expect(during.scrollTo).toBeNull()
    expect(during.state.isRunning).toBe(false)
    const after = followEnd(during.state, { ...look, now: 500, offset: 520 })
    expect(after.scrollTo).toBeGreaterThan(520)
  })

  // A long way is made by skipping to the last stretch (`planTrip`), and the list's own scroll of it
  // starts a few frames later.
  it('does not take a skip for the list being under way', () => {
    const look = { now: 0, offset: 500, end: 9000, isFollowing: true, isHeldOff: false, reach: 70 }
    let state = followEnd(INITIAL_FOLLOW, look).state
    state = followEnd(state, { ...look, now: 16, offset: 8400 }).state
    expect(followEnd(state, { ...look, now: 66, offset: 8400 }).scrollTo).toBeNull()
  })

  it('moves the same way at any frame rate', () => {
    const settle = (frame: number) => {
      let state: FollowState = { ...INITIAL_FOLLOW, isFollowing: true, isUnderway: true, offset: 0, end: 100, movedAt: 0 }
      let offset = 0
      for (let now = 1000; now <= 1100.01; now += frame) {
        const next = followEnd(state, { now, offset, end: 100, isFollowing: true, isHeldOff: false, reach: 70 })
        state = next.state
        offset = next.scrollTo ?? offset
      }
      return offset
    }
    expect(Math.abs(settle(100 / 6) - settle(100 / 12))).toBeLessThan(6)
  })
})
