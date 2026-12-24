import { ChatLabels, defaultLabels } from '../i18n'
import { SUPPORTED_LOCALES, translations } from '../locales'

describe('locale translations', () => {
  const labelKeys = Object.keys(defaultLabels) as Array<keyof ChatLabels>

  it.each(SUPPORTED_LOCALES)('%s has no empty-string label values', locale => {
    const translation = translations[locale]
    for (const key of Object.keys(translation) as Array<keyof ChatLabels>)
      expect(translation[key]).not.toBe('')
  })

  it.each(SUPPORTED_LOCALES)('%s has no label key unknown to ChatLabels (stale/renamed key)', locale => {
    const translation = translations[locale]
    for (const key of Object.keys(translation))
      expect(labelKeys).toContain(key)
  })

  // Not in every language: Polish has pairs of words that differ by the accent alone. So do short
  // words in these ("tu" and "tú").
  it.each(['de', 'es', 'fr'] as const)('%s spells a word with its accents everywhere', locale => {
    const words = Object.values(translations[locale]).join(' ').toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(word => word.length > 4)
    const withoutAccents = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const accented = new Map(words.filter(word => withoutAccents(word) !== word).map(word => [withoutAccents(word), word]))
    const misspelled = [...new Set(words)].filter(word => accented.has(word)).map(word => `${word}: ${accented.get(word)}`)
    expect(misspelled).toEqual([])
  })

  it('warns (without failing) about labels a locale has not caught up to yet', () => {
    // Partial translations are intentional (untranslated keys fall back to English), so a gap
    // is not a test failure - but it should be visible so translators know what is stale after
    // a new label is added to ChatLabels.
    const localesMissingLabels = SUPPORTED_LOCALES.map(locale => {
      const translation = translations[locale]
      const missing = labelKeys.filter(key => !(key in translation))
      return { locale, missing }
    }).filter(({ missing }) => missing.length > 0)

    for (const { locale, missing } of localesMissingLabels)
      console.warn(`[i18n] locale "${locale}" is missing translations for: ${missing.join(', ')} (falls back to English)`)

    expect(localesMissingLabels.map(({ locale }) => locale)).toEqual(expect.any(Array))
  })
})
