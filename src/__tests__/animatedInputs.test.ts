import { NodePath, parseSync, traverse, types as t } from '@babel/core'
import fs from 'fs'
import path from 'path'

// Reanimated runs an animated style again when a shared value in the updater's closure changes.
// It looks for them in arrays and plain objects, but not inside the functions the updater calls:
// what only a helper worklet of the component reads leaves the style at its first frame, and the
// record circle stayed a dot that way. Rendering cannot show it here, as Reanimated's mock runs
// every updater on every render.
const HOOKS = ['useAnimatedStyle', 'useAnimatedProps', 'useDerivedValue', 'useAnimatedReaction']

const root = path.join(__dirname, '..')
const listSources = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const full = path.join(dir, entry.name)
  if (entry.isDirectory())
    return entry.name === '__tests__' ? [] : listSources(full)
  return /\.(ts|tsx)$/.test(entry.name) ? [full] : []
})

/** `chrome` of `chrome.pause.value`: the variable the closure holds. */
const rootOf = (node: t.Node): string | null =>
  t.isIdentifier(node) ? node.name : t.isMemberExpression(node) ? rootOf(node.object) : null

/** The variables from outside `fn` whose shared values it reads, its helpers included. */
const readsOf = (fn: NodePath, seen = new Set<t.Node>()): Set<string> => {
  const names = new Set<string>()
  if (seen.has(fn.node))
    return names
  seen.add(fn.node)

  const add = (name: string | null) => {
    const scope = name && fn.scope.getBinding(name)?.scope
    if (name && scope && scope !== fn.scope && scope !== scope.getProgramParent())
      names.add(name)
  }
  fn.traverse({
    MemberExpression (member) {
      const { object, property } = member.node
      const isGet = t.isIdentifier(property, { name: 'get' }) && t.isCallExpression(member.parent) && !member.parent.arguments.length
      if (isGet || t.isIdentifier(property, { name: 'value' }))
        add(rootOf(object))
    },
    CallExpression (call) {
      helperOf(call, seen).forEach(add)
    },
  })
  return names
}

/** What a call to a function declared in the component reads; nothing for any other call. */
const helperOf = (call: NodePath<t.CallExpression>, seen: Set<t.Node>): Set<string> => {
  const { callee } = call.node
  const binding = t.isIdentifier(callee) ? call.scope.getBinding(callee.name) : undefined
  if (!binding || binding.scope === binding.scope.getProgramParent())
    return new Set()

  const init = binding.path.isVariableDeclarator() ? binding.path.get('init') as NodePath : binding.path
  return init.isFunction() ? readsOf(init, seen) : new Set()
}

const missedInputs = (code: string, filename: string) => {
  const missed: string[] = []
  const ast = parseSync(code, {
    filename, configFile: false, babelrc: false, parserOpts: { plugins: ['typescript', 'jsx'] },
  })
  traverse(ast as t.File, {
    CallExpression (hook) {
      const { callee } = hook.node
      if (!t.isIdentifier(callee) || !HOOKS.includes(callee.name))
        return

      const updater = hook.get('arguments')[0]
      if (!updater?.isFunction())
        return

      const own = new Set<string>()
      updater.traverse({
        Identifier (identifier) {
          if (identifier.isReferencedIdentifier())
            own.add(identifier.node.name)
        },
      })
      for (const name of readsOf(updater))
        if (!own.has(name))
          missed.push(`${path.relative(root, filename)}:${hook.node.loc?.start.line} ${callee.name} misses ${name}`)
    },
  })
  return missed
}

describe('animated styles', () => {
  it('tells a value only a helper reads from one the updater reads itself', () => {
    const component = (updater: string) => `
      function Dot ({ size }) {
        const frame = scale => {
          'worklet'
          return size.value * scale
        }
        const style = useAnimatedStyle(() => ${updater})
      }
    `
    expect(missedInputs(component('({ opacity: frame(1) })'), 'Dot.tsx')).toEqual([expect.stringContaining('misses size')])
    expect(missedInputs(component('({ opacity: frame(size.value) })'), 'Dot.tsx')).toEqual([])
  })

  it('follow every shared value they are drawn from', () => {
    const animated = listSources(root)
      .map(file => ({ file, code: fs.readFileSync(file, 'utf8') }))
      .filter(({ code }) => HOOKS.some(hook => code.includes(hook)))
    expect(animated.flatMap(({ file, code }) => missedInputs(code, file))).toEqual([])
  })
})
