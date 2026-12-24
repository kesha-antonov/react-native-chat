// The clock of the native events' `timeStamp`; the types the library is built with do not have it.
declare const performance: { now: () => number }

/** How long the native field may take to get a text once JavaScript is done with it. */
const FIELD_LAG_MS = 200

/** What was typed into `before` to make it `after`, and the part of `before` that follows it. */
function findTyped (before: string, after: string) {
  const length = after.length - before.length
  if (length <= 0)
    return null
  let start = 0
  while (start < before.length && before[start] === after[start])
    start++
  const rest = before.slice(start)
  return after.endsWith(rest) ? { typed: after.slice(start, start + length), rest } : null
}

/** A text JavaScript gave the field, which may still go on from the one it had. */
interface Replacement {
  /** What the field had, and what it was given. */
  old: string
  given: string
  /** What the field has with the keys pressed since, and what it should have. */
  field: string
  text: string
  /** From then on the field has the text it was given. */
  deadline: number
}

/**
 * Keeps the composer's text right while the native field and JavaScript disagree about it, which
 * they do for a moment around every send: they run side by side, and tell each other later.
 *
 * - A field that got a key before the text JavaScript gave it ignores that text (React Native
 *   counts the changes), and goes on from the old one. A sent message came back this way with the
 *   next letter after it, and went out again with the next one.
 * - Keys and presses that wait for a busy JavaScript are handled in one go, with no render between
 *   them, so the button sends the text it was last rendered with. The last letters were cut off
 *   the message and cleared from the field, and a second press sent the message again.
 */
export function createFieldText () {
  let shown = ''
  /** A change that has not been rendered: the field's own text, and the one that counts. */
  let unshown: { field: string, text: string, isReplaced: boolean } | null = null
  let replacement: Replacement | null = null
  /** Where the caret belongs in a text the field is corrected to. */
  let caret: { text: string, at: number } | null = null

  const change = (field: string, text: string, isReplaced = false) => {
    const made = { field, text, isReplaced }
    unshown = made
    // What is handled in one go is over by then, and the change was rendered, or refused by the app.
    Promise.resolve().then(() => {
      if (unshown === made)
        unshown = null
    })
  }

  const watch = (texts: Omit<Replacement, 'deadline'>) => {
    const made = { ...texts, deadline: Infinity }
    replacement = made
    // The field is told once JavaScript is free again.
    setTimeout(() => {
      made.deadline = performance.now() + FIELD_LAG_MS
    })
  }

  const put = (text: string, isReplaced: boolean) => {
    const field = unshown?.field ?? shown
    watch({ old: field, given: text, field, text })
    change(field, text, isReplaced)
  }

  return {
    /** The composer shows this text now. Returns where to put the caret if the field cannot tell. */
    onShown: (text: string) => {
      const at = caret?.text === text ? caret.at : null
      caret = null
      shown = text
      return at
    },

    /** The composer itself changes the text: a send clears it, an edit brings another one in. */
    replace: (text: string) => put(text, true),

    /** The user's own change of the text, but not through the field: an emoji from the panel. */
    edit: (text: string) => put(text, false),

    /**
     * The text that counts when the native field reports `field`. `changedAt` is when the user made
     * the change: a busy JavaScript hears of it much later.
     */
    read: (field: string, changedAt = performance.now()) => {
      const pending = replacement && changedAt > replacement.deadline ? null : replacement
      const late = pending && findTyped(pending.field, field)
      const onTime = pending && findTyped(pending.text, field)
      let text = field
      caret = null
      // Both fit when one text goes on from the other: the shorter addition is the one typed.
      if (pending && late && (!onTime || late.typed.length < onTime.typed.length)) {
        // All that was typed since, unless it is in more than one place.
        const all = findTyped(pending.old, field)
        const base = all ? pending.given : pending.text
        const { typed, rest } = all ?? late
        const end = base.endsWith(rest) ? base.length - rest.length : base.length
        text = base.slice(0, end) + typed + base.slice(end)
        caret = { text, at: end + typed.length }
        watch({ ...pending, field, text })
      } else {
        replacement = null
      }
      change(field, text)
      return text
    },

    /**
     * The text to send for the one the button was rendered with: with what is not on screen yet.
     * Null when there is none left: a press before this one sent it.
     */
    complete: (text: string) => {
      if (!unshown || text !== shown.trim())
        return text
      const latest = unshown.text.trim()
      return unshown.isReplaced || (text && !latest) ? null : latest
    },
  }
}

export type FieldText = ReturnType<typeof createFieldText>
