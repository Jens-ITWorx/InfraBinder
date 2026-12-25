import { readFileSync } from 'node:fs'

/** Every place that carries the application version must carry the one from package.json. */
const read = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
const json = (path) => JSON.parse(read(path))
const matches = (path, pattern) => [...read(path).matchAll(pattern)].map((match) => match[1])

const { version } = json('package.json')
const lock = json('package-lock.json')
const serverLock = json('server/package-lock.json')

const places = {
  'package-lock.json version': [lock.version],
  'package-lock.json root package': [lock.packages[''].version],
  'server/package.json': [json('server/package.json').version],
  'server/package-lock.json version': [serverLock.version],
  'server/package-lock.json root package': [serverLock.packages[''].version],
  'server/package-lock.json infrabinder link': [serverLock.packages['..']?.version],
  'src/lib/release.ts APP_VERSION': matches('src/lib/release.ts', /^export const APP_VERSION = '([^']*)'/gm),
  'README.md InfraBinder v…': matches('README.md', /InfraBinder v(\d[\w.-]*\w)/g),
  'CHANGELOG.md newest release': matches('CHANGELOG.md', /^## (\d[\w.-]*)/gm).slice(0, 1),
  'Dockerfile ARG APP_VERSION': matches('Dockerfile', /^ARG APP_VERSION=(\S*)/gm),
  'docker-compose.yml APP_VERSION': matches('docker-compose.yml', /^\s*APP_VERSION: (?:\$\{APP_VERSION:-)?([^}\s]*)/gm),
  '.env.example APP_VERSION': matches('.env.example', /^APP_VERSION=(\S*)/gm),
}

const failed = Object.entries(places)
  .filter(([, found]) => !found.length || found.some((value) => value !== version))
  .map(([place, found]) => ({ place, found: found.length ? found : 'no version', expected: version }))

if (failed.length) {
  console.error(JSON.stringify({ status: 'failed', version, failed }, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({ status: 'passed', version, checked: Object.keys(places) }, null, 2))
