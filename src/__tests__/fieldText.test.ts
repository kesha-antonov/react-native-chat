import { createFieldText } from '../Chat/fieldText'

/** A field that shows `text`, given `next` by the composer. */
const replaced = (text: string, next: string) => {
  const field = createFieldText()
  field.onShown(text)
  field.replace(next)
  return field
}

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('a key pressed before the field was cleared of a sent text', () => {
  it('is all that counts of what the field reports', () => {
    const field = replaced('One', '')
    expect(field.read('OneT')).toBe('T')
    // The field was given 'T', and the next key was faster again.
    expect(field.read('OneTw')).toBe('Tw')
    // Now it has it.
    expect(field.read('Two')).toBe('Two')
  })

  it('may have been typed anywhere', () => {
    expect(replaced('Hello world', '').read('Hello, world')).toBe(',')
  })

  it('is added to the text that took the place of the old one', () => {
    expect(replaced('An edited message', 'Draft').read('An edited message!')).toBe('Draft!')
  })

  it('keeps its place in it', () => {
    expect(replaced('Hi @jo there', 'Hi @john there').read('Hi @jox there')).toBe('Hi @johnx there')
  })
})

describe('keys that all came before the field was cleared', () => {
  it('stay in the order they were typed, wherever the caret was', () => {
    const field = replaced('reet', '')
    expect(field.read('reewt')).toBe('w')
    expect(field.read('reewat')).toBe('wa')
    expect(field.read('reewatt')).toBe('wat')
  })

  it('stay in order when they start like the old text', () => {
    const field = replaced('a', '')
    expect(field.read('aa')).toBe('a')
    expect(field.read('aab')).toBe('ab')
  })

  it('are all there when they were typed in two places', () => {
    const field = replaced('ab', '')
    expect(field.read('xab')).toBe('x')
    expect(field.read('xaby')).toBe('xy')
  })

  it('stay in order in the text that took the place of the old one', () => {
    const field = replaced('Hi @jo there', 'Hi @john there')
    expect(field.read('Hi @jox there')).toBe('Hi @johnx there')
    expect(field.read('Hi @joxy there')).toBe('Hi @johnxy there')
  })
})

// React Native puts the caret at the start of a field whose text it makes shorter.
describe('the caret', () => {
  it('goes after the key that came before the field had its new text', () => {
    const field = replaced('Hi @jo there', 'Hi @john there')
    expect(field.onShown(field.read('Hi @jox there'))).toBe('Hi @johnx'.length)
  })

  it('goes there once', () => {
    const field = replaced('One', '')
    expect(field.onShown(field.read('OneT'))).toBe(1)
    expect(field.onShown('T')).toBeNull()
  })

  it('is left alone in a field that is right by itself', () => {
    const field = replaced('One', '')
    expect(field.onShown(field.read('T'))).toBeNull()
  })
})

describe('a field that has its new text', () => {
  it('is taken at its word', () => {
    const field = replaced('One', '')
    expect(field.read('T')).toBe('T')
    expect(field.read('Tw')).toBe('Tw')
  })

  it('may hold the same letters again', () => {
    const field = replaced('a', '')
    expect(field.read('a')).toBe('a')
    expect(field.read('ab')).toBe('ab')
  })

  it('may hold a letter typed before it was cleared, and the same again', () => {
    const field = replaced('a', '')
    expect(field.read('aa')).toBe('a')
    expect(field.read('ab')).toBe('ab')
  })

  it('may hold a text that goes on from the old one', () => {
    expect(replaced('Hi', 'Hi there').read('Hi there!')).toBe('Hi there!')
  })

  it('is expected to have it in a moment', () => {
    const field = replaced('One', '')
    jest.advanceTimersByTime(500)
    expect(field.read('One more')).toBe('One more')
  })

  // Android hands over only the last of the changes that waited for a busy JavaScript.
  it('had it when the change was made, however many keys the change is', () => {
    const field = replaced('ok', '')
    jest.advanceTimersByTime(0)
    expect(field.read('ok then', performance.now() + 500)).toBe('ok then')
  })
})

describe('a key that waited for a busy JavaScript', () => {
  it('still counts by the time it was pressed', () => {
    const field = replaced('One', '')
    jest.advanceTimersByTime(0)
    const pressedAt = performance.now() + 5
    jest.advanceTimersByTime(500)
    expect(field.read('OneT', pressedAt)).toBe('T')
  })
})

describe('a text to send', () => {
  it('has the keys that are not on screen yet', () => {
    const field = createFieldText()
    field.onShown('sev')
    field.read('seven eight ')
    expect(field.complete('sev')).toBe('seven eight')
  })

  it('has an emoji that is not on screen yet', () => {
    const field = createFieldText()
    field.onShown('Hi')
    field.edit('Hi \u{1F44B}')
    expect(field.complete('Hi')).toBe('Hi \u{1F44B}')
  })

  it('has gone out already when its place was taken', () => {
    expect(replaced('One', '').complete('One')).toBeNull()
  })

  it('may be the same again, once it is on screen', async () => {
    const field = replaced('One', '')
    field.onShown('')
    await Promise.resolve()
    field.read('One')
    field.onShown('One')
    await Promise.resolve()
    expect(field.complete('One')).toBe('One')
  })

  it('is left alone when it is not the text on screen', () => {
    const field = createFieldText()
    field.onShown('sev')
    field.read('seven eight')
    expect(field.complete('A sticker')).toBe('A sticker')
  })

  // The app may have refused it: a limit, or letters where it takes digits.
  it('has no keys that had their chance to be shown', async () => {
    const field = createFieldText()
    field.onShown('123')
    field.read('123a')
    await Promise.resolve()
    expect(field.complete('123')).toBe('123')
  })
})
