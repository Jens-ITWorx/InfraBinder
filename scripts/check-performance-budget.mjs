import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

/**
 * Budgets for what a browser has to download, compressed the way Nginx sends it. Fonts and images
 * are not included. Raise a limit only together with the reason for the growth.
 */
const budgets = {
  // The sign-in page: everything index.html loads.
  loginGzip: 102_000,
  // The sign-in page plus the workspace that opens after it.
  appGzip: 305_000,
  // Any single file, with separate limits for the libraries, the sample data and the main style sheet.
  fileGzip: 18_000,
  namedFileGzip: { 'vendor.js': 70_000, 'react-vendor.js': 61_000, 'data-seed.js': 28_000, 'index.css': 22_500 },
}

const dist = join(process.cwd(), 'dist')
const assets = new Map(readdirSync(join(dist, 'assets'))
  .filter((name) => /\.(?:js|css)$/.test(name))
  .map((name) => {
    const content = readFileSync(join(dist, 'assets', name))
    return [name, { text: content.toString('utf8'), bytes: content.length, gzip: gzipSync(content, { level: 6 }).length }]
  }))

/** The given files plus every chunk they import statically. */
function withStaticImports(names) {
  const loaded = new Set()
  const queue = [...names]
  while (queue.length) {
    const name = queue.pop()
    if (loaded.has(name)) continue
    if (!assets.has(name)) throw new Error(`dist/assets/${name} is referenced but missing; run npm run build again`)
    loaded.add(name)
    if (name.endsWith('.js')) {
      for (const match of assets.get(name).text.matchAll(/(?:\bfrom|\bimport)\s*["'`]\.\/([^"'`]+\.js)["'`]/g)) queue.push(match[1])
    }
  }
  return loaded
}

const html = readFileSync(join(dist, 'index.html'), 'utf8')
const entry = html.match(/<script[^>]+src="\/assets\/([^"]+\.js)"/)?.[1]
if (!entry) throw new Error('dist/index.html has no entry script; run npm run build again')
const login = withStaticImports([...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)].map((match) => match[1]))

// The entry loads the workspace with import(`./App-….js`) and lists the files that come with it.
const entryText = assets.get(entry).text
const appImport = entryText.match(/import\(["'`]\.\/(App-[^"'`]+\.js)["'`]\)[^[]{0,40}__vite__mapDeps\(\[([\d,]+)\]\)/)
const dependencies = JSON.parse(entryText.match(/m\.f\|\|\(m\.f=(\[[^\]]*\])/)?.[1] ?? '[]')
if (!appImport || !dependencies.length) throw new Error('Could not find the workspace chunk in the entry script; adapt scripts/check-performance-budget.mjs')
const workspace = appImport[2].split(',').map((index) => dependencies[Number(index)].replace('assets/', ''))
const app = withStaticImports([...login, appImport[1], ...workspace])

const gzip = (names) => [...names].reduce((sum, name) => sum + assets.get(name).gzip, 0)
const loginGzip = gzip(login)
const appGzip = gzip(app)
const files = [...assets].map(([name, { bytes, gzip: size }]) => ({ name, bytes, gzip: size })).sort((a, b) => b.gzip - a.gzip)
const failures = []
if (loginGzip > budgets.loginGzip) failures.push(`Sign-in page: ${loginGzip} bytes compressed, limit ${budgets.loginGzip}`)
if (appGzip > budgets.appGzip) failures.push(`Sign-in page and workspace: ${appGzip} bytes compressed, limit ${budgets.appGzip}`)
for (const { name, gzip: size } of files) {
  const limit = budgets.namedFileGzip[name.replace(/-[\w-]{8}(?=\.\w+$)/, '')] ?? budgets.fileGzip
  if (size > limit) failures.push(`File ${name}: ${size} bytes compressed, limit ${limit}`)
}

if (failures.length) {
  console.error(`Performance budget failed:\n- ${failures.join('\n- ')}`)
  process.exit(1)
}
const total = (extension) => files.filter(({ name }) => name.endsWith(extension)).reduce((sum, { bytes }) => sum + bytes, 0)
console.log(JSON.stringify({
  status: 'passed',
  loginGzip: `${loginGzip} of ${budgets.loginGzip}`,
  appGzip: `${appGzip} of ${budgets.appGzip}`,
  largestFiles: files.slice(0, 6),
  uncompressedJavaScript: total('.js'),
  uncompressedCss: total('.css'),
}, null, 2))
