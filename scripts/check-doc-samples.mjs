// Type-checks the code samples of the guides against the library's own source,
// so a sample cannot outlive the API it shows.
//
// Every ```ts and ```tsx block of the guides is taken as a whole file. A
// fragment that cannot stand on its own is marked ```js or ```jsx and is not
// checked.

import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// The other pages show fragments, these two are read as whole files
const GUIDES = ['website/docs/build-a-chat-screen.md', 'website/docs/chat-ui-libraries.md']
const OUT = join(ROOT, 'example', 'doc-samples')
const TSCONFIG = {
  extends: '../../tsconfig.json',
  compilerOptions: {
    noEmit: true,
    // As in a new Expo app
    lib: ['DOM', 'ESNext'],
    rootDir: '../..',
    typeRoots: ['../../node_modules/@types'],
    paths: { '@kesha-antonov/react-native-chat': ['../../src/index'] },
  },
  include: ['.', '../../types.d.ts'],
  exclude: [],
}

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

let count = 0
for (const file of GUIDES) {
  const markdown = readFileSync(join(ROOT, file), 'utf8')
  for (const [block, extension, code] of markdown.matchAll(/^```(tsx?)[^\n]*\n([\s\S]*?)^```/gm)) {
    const line = markdown.slice(0, markdown.indexOf(block)).split('\n').length
    const name = file.split('/').pop().replace(/\.mdx?$/, '')
    // A sample that starts with `// chat.ts` can be imported by the others.
    // The rest are named by page and line.
    const own = /^\/\/ ([\w-]+\.tsx?)\n/.exec(code)
    writeFileSync(join(OUT, own ? own[1] : `${name}-line-${line}.${extension}`), `${code}\nexport {}\n`)
    count += 1
  }
}
writeFileSync(join(OUT, 'tsconfig.json'), JSON.stringify(TSCONFIG, null, 2))

try {
  execFileSync(join(ROOT, 'node_modules/.bin/tsc'), ['-p', OUT], { stdio: 'inherit' })
  console.log(`${count} code samples of the guides type-check`)
}
catch (error) {
  // tsc has printed its own errors, anything else is a fault of this script
  if (error.status == null) throw error
  process.exitCode = 1
}
finally {
  rmSync(OUT, { recursive: true, force: true })
}
