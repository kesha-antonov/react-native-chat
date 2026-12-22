const CLOSERS: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
// Punctuation that ends a sentence (or a quote) rather than the link.
const SENTENCE_END = new Set(['.', ',', ';', ':', '!', '?', '\'', '"', '\u00BB', '\u201D', '\u2019'])

/**
 * A URL cut out of running text, without the punctuation that belongs to the sentence around it:
 * "(see https://a.com/b)." is a link to https://a.com/b. A closing bracket stays when the URL
 * opened it, as in https://en.wikipedia.org/wiki/Foo_(bar).
 */
export function trimUrlEnd (url: string): string {
  // Counted once and kept up to date, so a long run of brackets costs one pass.
  const counts: Record<string, number> = {}
  for (const char of url)
    if (char in CLOSERS || char === '(' || char === '[' || char === '{')
      counts[char] = (counts[char] ?? 0) + 1

  let end = url.length
  while (end > 0) {
    const char = url[end - 1]
    if (char in CLOSERS && counts[char] > (counts[CLOSERS[char]] ?? 0))
      counts[char]--
    else if (!SENTENCE_END.has(char))
      break
    end--
  }
  return url.slice(0, end)
}
