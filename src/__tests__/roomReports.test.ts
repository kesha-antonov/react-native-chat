import { SharedValue } from 'react-native-reanimated'

import { AnimatedList } from '../MessagesContainer'
import { keepRoomQuiet } from '../MessagesContainer/roomReports'

// The keyboard-aware list tells the engine's handle of a new inset in one of two ways: one also
// sends the list to its end when it stands there, the other, used with the keyboard up, does not.
const setup = () => {
  const reports: string[] = []
  const list = {
    reportContentInset: (inset: { bottom: number }) => reports.push(`${inset.bottom}, to the end`),
    reportContentInsetForScrollInternal: (inset: { bottom: number }) => reports.push(`${inset.bottom}`),
  }
  let height = 0
  keepRoomQuiet(list as unknown as AnimatedList, { get: () => height } as SharedValue<number>)
  return {
    list,
    reports,
    lift: (next: number) => {
      height = next
    },
  }
}

describe('keepRoomQuiet', () => {
  it('does not send the list to its end for the room a panel takes and gives back', () => {
    const { list, reports, lift } = setup()
    lift(200)
    list.reportContentInset({ bottom: 200 })
    lift(0)
    list.reportContentInset({ bottom: 0 })
    expect(reports).toEqual(['200', '0'])
  })

  it('does not either once the keyboard has gone, whose room was told of with it up', () => {
    const { list, reports, lift } = setup()
    lift(294)
    list.reportContentInsetForScrollInternal({ bottom: 294 })
    lift(0)
    list.reportContentInset({ bottom: 0 })
    expect(reports).toEqual(['294', '0'])
  })

  it('leaves an inset of the app to the list', () => {
    const { list, reports, lift } = setup()
    list.reportContentInset({ bottom: 50 })
    lift(200)
    list.reportContentInset({ bottom: 250 })
    list.reportContentInset({ bottom: 260 })
    expect(reports).toEqual(['50, to the end', '250', '260, to the end'])
  })

  it('leaves alone a list that knows only one way', () => {
    const reportContentInset = jest.fn()
    const list = { reportContentInset } as unknown as AnimatedList
    keepRoomQuiet(list, { get: () => 0 } as SharedValue<number>)
    expect(list.reportContentInset).toBe(reportContentInset)
  })
})
