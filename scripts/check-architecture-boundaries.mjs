import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const SRC_DIR = 'src'
const sourceFiles = []

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const filePath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(filePath)
    } else if (/\.(tsx?|jsx?)$/.test(entry.name)) {
      sourceFiles.push(toPosix(filePath))
    }
  }
}

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

/** Every module a file refers to: static, side-effect, re-exported, `import()` and `import('…').Type`. */
function readImports(filePath) {
  const source = ts.createSourceFile(filePath, readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, false)
  const imports = []
  function add(specifier, lazy = false) {
    if (specifier && ts.isStringLiteralLike(specifier)) imports.push({ specifier: specifier.text, lazy })
    else if (lazy) throw new Error(`${filePath}: import() needs a literal path, otherwise its layer cannot be checked`)
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier)
    else if (ts.isImportTypeNode(node)) add(node.argument.literal)
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0], true)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return imports
}

function resolveImport(fromFile, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), specifier))
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ]
  return candidates.find((candidate) => fileSet.has(candidate)) ?? null
}

function layerOf(filePath) {
  if (filePath.startsWith('src/app/')) return 'app'
  if (filePath.startsWith('src/components/')) return 'components'
  if (filePath.startsWith('src/features/')) return 'features'
  if (filePath.startsWith('src/lib/')) return 'lib'
  if (filePath.startsWith('src/types/')) return 'types'
  if (filePath.startsWith('src/data/')) return 'data'
  return 'root'
}

function featureOf(filePath) {
  const match = filePath.match(/^src\/features\/([^/]+)/)
  return match?.[1] ?? ''
}

function isForbiddenImport(fromFile, toFile) {
  const fromLayer = layerOf(fromFile)
  const toLayer = layerOf(toFile)
  if (fromLayer === 'lib' && ['app', 'components', 'features'].includes(toLayer)) {
    return 'lib must stay UI-free and cannot import app/components/features'
  }
  if (fromLayer === 'components' && ['app', 'features'].includes(toLayer)) {
    return 'shared components cannot import app/features'
  }
  if (fromLayer === 'types' && ['app', 'components', 'features'].includes(toLayer)) {
    return 'shared types cannot import app/components/features'
  }
  if (fromLayer === 'features' && toLayer === 'app') {
    return 'features cannot import app'
  }
  if (fromLayer === 'features' && toLayer === 'features') {
    const fromFeature = featureOf(fromFile)
    const toFeature = featureOf(toFile)
    if (fromFeature !== toFeature && toFeature !== 'shared') {
      return `feature "${fromFeature}" cannot import feature "${toFeature}" internals`
    }
  }
  return ''
}

function findCycles(graph) {
  const cycles = []
  const visited = new Set()
  const stack = []

  function visit(node) {
    const stackIndex = stack.indexOf(node)
    if (stackIndex >= 0) {
      cycles.push([...stack.slice(stackIndex), node])
      return
    }
    if (visited.has(node)) return
    visited.add(node)
    stack.push(node)
    for (const next of graph.get(node) ?? []) {
      visit(next)
    }
    stack.pop()
  }

  for (const file of graph.keys()) {
    visit(file)
  }
  return cycles
}

walk(SRC_DIR)
const fileSet = new Set(sourceFiles)
const graph = new Map(sourceFiles.map((filePath) => [filePath, []]))
const violations = []

for (const filePath of sourceFiles) {
  for (const { specifier, lazy } of readImports(filePath)) {
    const resolved = resolveImport(filePath, specifier)
    if (!resolved) continue
    // A lazy import runs after both modules are loaded, so it cannot cause an initialization cycle.
    if (!lazy) graph.get(filePath).push(resolved)
    const reason = isForbiddenImport(filePath, resolved)
    if (reason) {
      violations.push({ from: filePath, to: resolved, reason })
    }
  }
}

if (violations.length) {
  console.error('Architecture boundary violations:')
  for (const violation of violations) {
    console.error(`- ${violation.from} -> ${violation.to}: ${violation.reason}`)
  }
  process.exitCode = 1
} else {
  console.log('Architecture boundaries: passed')
}

const cycles = findCycles(graph)
if (cycles.length) {
  console.error('Circular import violations:')
  for (const cycle of cycles) {
    console.error(`- ${cycle.join(' -> ')}`)
  }
  process.exitCode = 1
} else {
  console.log('Circular imports: none')
}

if (!existsSync('docs/reference/ARCHITECTURE_GUIDE.md')) {
  console.log('Architecture guide: docs/reference/ARCHITECTURE_GUIDE.md not found')
}
