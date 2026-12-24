import {
  FLIGHT_MAX_LAG,
  SEND_FLIGHT_EXPECT_MS,
  abandonSendFlight,
  expectSendFlight,
  finishSendFlight,
  flightLag,
  isSendFlightExpected,
  landSendFlight,
  onSendFlightFinished,
  onSendFlightTarget,
  resetSendFlights,
} from '../components/sendFlight'

const voiceTarget = { x: 40, y: 500, radius: 22, color: '#fff' }

describe('sendFlight', () => {
  beforeEach(() => resetSendFlights())

  it('refuses a landing nobody expects', () => {
    expect(isSendFlightExpected('voice')).toBe(false)
    expect(landSendFlight('voice', voiceTarget)).toBe(false)
  })

  it('hands an expected target to the source, once', () => {
    const onTarget = jest.fn()
    onSendFlightTarget('voice', onTarget)
    expectSendFlight('voice', 1000)
    expect(isSendFlightExpected('voice', 1200)).toBe(true)

    expect(landSendFlight('voice', voiceTarget, 1200)).toBe(true)
    expect(onTarget).toHaveBeenCalledWith(voiceTarget)
    // A second message (or a remount) does not steal the flight.
    expect(landSendFlight('voice', voiceTarget, 1300)).toBe(false)
    expect(isSendFlightExpected('voice', 1300)).toBe(false)
  })

  it('replays a target that landed before the source subscribed', () => {
    expectSendFlight('round', 0)
    const target = { x: 10, y: 20, size: 200 }
    expect(landSendFlight('round', target, 10)).toBe(true)
    const onTarget = jest.fn()
    onSendFlightTarget('round', onTarget)
    expect(onTarget).toHaveBeenCalledWith(target)
  })

  it('expires an expectation', () => {
    expectSendFlight('voice', 0)
    expect(landSendFlight('voice', voiceTarget, SEND_FLIGHT_EXPECT_MS + 1)).toBe(false)
  })

  it('refuses a late landing once the source has given up', () => {
    expectSendFlight('voice', 0)
    abandonSendFlight('voice')
    expect(landSendFlight('voice', voiceTarget, 10)).toBe(false)
  })

  it('tells the target when the flight lands, and only the right kind', () => {
    const onVoice = jest.fn()
    const onRound = jest.fn()
    onSendFlightFinished('voice', onVoice)
    onSendFlightFinished('round', onRound)
    expectSendFlight('voice', 0)
    landSendFlight('voice', voiceTarget, 10)

    finishSendFlight('voice')
    expect(onVoice).toHaveBeenCalledTimes(1)
    expect(onRound).not.toHaveBeenCalled()
    // Listeners are one-shot.
    finishSendFlight('voice')
    expect(onVoice).toHaveBeenCalledTimes(1)
  })

  it('unsubscribes', () => {
    const onTarget = jest.fn()
    const off = onSendFlightTarget('voice', onTarget)
    off()
    expectSendFlight('voice', 0)
    landSendFlight('voice', voiceTarget, 10)
    expect(onTarget).not.toHaveBeenCalled()
  })
})

describe('flightLag', () => {
  it('is all the list has left to scroll by the time the flight lands', () => {
    expect(flightLag(1, 4290, 4300)).toBe(10)
    expect(flightLag(1, 4300, 4300)).toBe(0)
  })

  it('leaves the circle near the resting place while the message is still far off', () => {
    expect(flightLag(1, 3650, 4300)).toBe(FLIGHT_MAX_LAG)
    // Less than the way from the button's centre to the composer.
    expect(FLIGHT_MAX_LAG).toBeLessThan(37)
  })

  it('does not pull the circle down on its way there', () => {
    expect(flightLag(0, 4225, 4300)).toBe(0)
    expect(flightLag(0.3, 4240, 4300)).toBeLessThan(2)
  })
})
