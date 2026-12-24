import { Platform } from 'react-native'

import { createEarlyMount } from '../MessagesContainer/earlyMount'

const OS = Platform.OS
const setPlatform = (os: string) => Object.defineProperty(Platform, 'OS', { configurable: true, value: os })

describe('createEarlyMount', () => {
  afterEach(() => {
    setPlatform(OS)
  })

  it('sets a prop on the view when the first row is committed, and only then', () => {
    setPlatform('ios')
    const setNativeProps = jest.fn()
    const earlyMount = createEarlyMount(true)
    earlyMount.setView({ setNativeProps })
    expect(setNativeProps).not.toHaveBeenCalled()

    earlyMount.onRowCommit()
    earlyMount.onRowCommit()
    earlyMount.onRowCommit()

    expect(setNativeProps).toHaveBeenCalledTimes(1)
  })

  it('leaves the view as it is: the prop it sets is the one a view has anyway', () => {
    setPlatform('ios')
    const setNativeProps = jest.fn()
    const earlyMount = createEarlyMount(true)
    earlyMount.setView({ setNativeProps })

    earlyMount.onRowCommit()

    expect(setNativeProps).toHaveBeenCalledWith({ style: { opacity: 1 } })
  })

  it('does nothing once the list shows its rows', () => {
    setPlatform('ios')
    const setNativeProps = jest.fn()
    const earlyMount = createEarlyMount(true)
    earlyMount.setView({ setNativeProps })

    earlyMount.stop()
    earlyMount.onRowCommit()

    expect(setNativeProps).not.toHaveBeenCalled()
  })

  it('does nothing for a list that shows its rows from the start', () => {
    setPlatform('ios')
    const setNativeProps = jest.fn()
    const earlyMount = createEarlyMount(false)
    earlyMount.setView({ setNativeProps })

    earlyMount.onRowCommit()

    expect(setNativeProps).not.toHaveBeenCalled()
  })

  it('does nothing off iOS', () => {
    for (const os of ['android', 'web']) {
      setPlatform(os)
      const setNativeProps = jest.fn()
      const earlyMount = createEarlyMount(true)
      earlyMount.setView({ setNativeProps })

      earlyMount.onRowCommit()

      expect(setNativeProps).not.toHaveBeenCalled()
    }
  })

  it('takes a row committed before the view is there, or after it has gone, without a view to set it on', () => {
    setPlatform('ios')
    const setNativeProps = jest.fn()
    const earlyMount = createEarlyMount(true)

    expect(() => earlyMount.onRowCommit()).not.toThrow()

    earlyMount.setView({ setNativeProps })
    earlyMount.setView(null)
    expect(() => earlyMount.onRowCommit()).not.toThrow()
    expect(setNativeProps).not.toHaveBeenCalled()
  })

  it('takes a view that cannot set props', () => {
    setPlatform('ios')
    const earlyMount = createEarlyMount(true)
    earlyMount.setView({})

    expect(() => earlyMount.onRowCommit()).not.toThrow()
  })
})
