import { planTrip, Trip } from './listTrip'
import { AnimatedList } from './types'

type Rows = NonNullable<Trip['rows']>
type State = ReturnType<AnimatedList['getState']>
type Row = State['data'][number]

/** The list sets out without the rows it goes to if they take longer than this. */
const DRAW_WAIT_MS = 250

/** How a row is asked for, as `scrollToIndex` takes it. */
interface RowScroll {
  animated?: boolean
  viewPosition?: number
  viewOffset?: number
}

/** A scroll of the list to a row. */
interface Way {
  list: AnimatedList
  getIndex: (state: State) => number | undefined
  params: RowScroll
  isToEnd?: boolean
  scroll: () => Promise<void>
}

/** Where in the list a row goes that was not told: the list's last one to its bottom, any other to its top. */
const viewPositionOf = ({ viewPosition }: RowScroll, index: number | undefined, { data }: State) =>
  viewPosition ?? (index === data.length - 1 ? 1 : 0)

/** What `planTrip` makes of a way as the list is now, and where the list skips to first. */
function planWay ({ list, getIndex, params }: Way) {
  const state = list.getState()
  const viewport = state.scrollLength
  // A list that has not been laid out goes nowhere yet.
  const index = viewport > 0 ? getIndex(state) : undefined
  if (index == null || state.positionAtIndex(index) == null)
    return { rows: null, skipTo: null }

  const last = state.data.length - 1
  const position = (row: number) => state.positionAtIndex(row) ?? NaN
  const viewPosition = viewPositionOf(params, index, state)
  const viewOffset = params.viewOffset ?? 0
  const asked = position(index) - viewOffset - viewPosition * (viewport - (state.sizeAtIndex(index) ?? 0))
  // It cannot go past its ends.
  const target = Math.max(0, Math.min(asked, position(last) + (state.sizeAtIndex(last) ?? 0) - viewport))
  const { rows, stretch } = planTrip({
    from: position(state.start),
    target,
    viewport,
    count: last + 1,
    positionAtIndex: state.positionAtIndex,
    sizeAtIndex: state.sizeAtIndex,
  })
  return {
    rows,
    skipTo: stretch == null ? null : { index, animated: false, viewPosition, viewOffset: viewOffset + asked - target + stretch },
  }
}

function areDrawn (list: AnimatedList, [first, last]: Rows) {
  const { sizeAtIndex, elementAtIndex } = list.getState()
  for (let index = first; index <= last; index += 1)
    if (sizeAtIndex(index) == null || elementAtIndex(index) == null)
      return false
  return true
}

/**
 * The list's long ways, to the newest message or to a quoted one, made as `planTrip` has it. `wrap`
 * gives the list's ref that scrolls to its rows this way, whoever asks for them.
 */
export function createListTrips ({ keepRows, onWayToEnd, getHiddenTop }: {
  /** Has the list draw these rows and hold on to them, wherever it is scrolled to; `null` lets go. */
  keepRows: (rows: Rows | null) => void
  /** The list sets out for its end, with this as its first row; `null` once it is not on that way. */
  onWayToEnd: (firstRow: Row | null) => void
  /** How much of the list's top is out of sight, behind what is above the chat (`ListFrame`). */
  getHiddenTop: () => number
}) {
  let kept: Rows | null = null
  let isOnWayToEnd = false
  // The trip that waits for its rows.
  let waiting: { frame: number, resolve: () => void } | null = null
  let latest = 0

  const keep = (rows: Rows | null) => {
    if (rows !== kept)
      keepRows(rows)
    kept = rows
  }

  const setWayToEnd = (firstRow: Row | null) => {
    if (isOnWayToEnd !== (firstRow !== null))
      onWayToEnd(firstRow)
    isOnWayToEnd = firstRow !== null
  }

  const stopWaiting = () => {
    if (!waiting)
      return
    cancelAnimationFrame(waiting.frame)
    waiting.resolve()
    waiting = null
  }

  /** The user has taken over, or a scroll of another kind has: the list is not going there. */
  const callOff = () => {
    stopWaiting()
    latest += 1
    keep(null)
    setWayToEnd(null)
  }

  // Lets go of the rows once the list is there, unless it is on another trip by then.
  const setOut = ({ list, isToEnd, scroll }: Way) => {
    const trip = latest
    const arrive = () => {
      if (trip !== latest)
        return
      keep(null)
      setWayToEnd(null)
    }
    // Guarded for lists that apps put in its place in their tests, which tell nothing back.
    setWayToEnd(isToEnd ? list.getState().data?.[0] ?? null : null)
    return Promise.resolve(scroll()).then(arrive, arrive)
  }

  const go = (way: Way): Promise<void> => {
    if (way.params.animated === false) {
      callOff()
      return way.scroll()
    }

    stopWaiting()
    latest += 1
    const { rows } = planWay(way)
    if (!rows)
      return setOut(way)

    keep(rows)
    return new Promise(resolve => {
      const until = Date.now() + DRAW_WAIT_MS
      const wait = () => {
        waiting = { frame: requestAnimationFrame(look), resolve }
      }
      const look = () => {
        const { rows: needed, skipTo } = planWay(way)
        const [first, last] = kept ?? rows
        // Drawn, the rows can turn out shorter than guessed, which brings more of them into sight.
        if (needed && (needed[0] < first || needed[1] > last))
          keep([Math.min(needed[0], first), Math.max(needed[1], last)])
        if (kept && !areDrawn(way.list, kept) && Date.now() < until) {
          wait()
          return
        }
        waiting = null
        if (skipTo)
          way.list.scrollToIndex(skipTo)
        setOut(way).then(resolve)
      }
      wait()
    })
  }

  const wrap = (list: AnimatedList): AnimatedList => {
    // Takes a row to its place in what is on screen of the list.
    const goToRow = <Params extends RowScroll>(
      asked: Params,
      getIndex: Way['getIndex'],
      scroll: (params: Params) => Promise<void>
    ) => {
      const hidden = getHiddenTop()
      const state = list.getState()
      const share = hidden > 0 ? 1 - viewPositionOf(asked, getIndex(state), state) : 0
      const params = share > 0 ? { ...asked, viewOffset: (asked.viewOffset ?? 0) + hidden * share } : asked
      return go({ list, getIndex, params, scroll: () => scroll(params) })
    }
    const instead = <Args extends unknown[], Result>(scroll: (...args: Args) => Result) => (...args: Args) => {
      callOff()
      return scroll(...args)
    }
    return {
      ...list,
      scrollToEnd: options => go({
        list,
        getIndex: state => state.data.length - 1,
        params: { ...options, viewPosition: 1 },
        isToEnd: true,
        scroll: () => list.scrollToEnd(options),
      }),
      scrollToKey: params => goToRow(params, state => state.indexByKey(params.key), way => list.scrollToKey(way)),
      scrollToIndex: params => goToRow(params, () => params.index, way => list.scrollToIndex(way)),
      scrollToItem: params => goToRow(params, state => state.data.indexOf(params.item), way => list.scrollToItem(way)),
      scrollToOffset: instead(list.scrollToOffset),
      scrollIndexIntoView: instead(list.scrollIndexIntoView),
      scrollItemIntoView: instead(list.scrollItemIntoView),
      cancelScroll: instead(list.cancelScroll),
    }
  }

  return { wrap, callOff }
}
