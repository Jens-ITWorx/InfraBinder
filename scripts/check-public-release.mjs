import { parseYaml } from './checkParsers.mjs'
import { readRepositoryFiles } from './checkSources.mjs'

/**
 * Keeps private files, addresses and hostnames out of the public repository, and the public demo in.
 * `--head` checks the committed tree instead of the working copy. Secrets: scripts/check-secrets.mjs.
 */
const scanHead = process.argv.includes('--head')
const files = readRepositoryFiles({ head: scanHead })
const findings = []

// --- Files that never belong in the repository ----------------------------

const privateFiles = [
  ['local state or generated output', /^(?:data|server\/data|artifacts|qa-artifacts)\//],
  ['environment file', /(?:^|\/)\.env(?!(?:\.[^/]*)?\.example$)[^/]*$/],
  ['database', /\.(?:sqlite3?|db|sql|dump)(?:[-.][^/]*)?$/i],
  ['private key or keystore', /(?:^|\/)(?:id_(?:rsa|dsa|ecdsa|ed25519)|[^/]+\.(?:pem|key|pfx|p12|ppk|jks|keystore|kdbx)|\.htpasswd|authorized_keys|known_hosts)$/i],
  ['private Compose configuration', /(?:^|\/)(?:docker-)?compose\.(?:private|override|local|site)\.ya?ml$|(?:^|\/)site\.compose\.ya?ml$/i],
  ['private Homelab dataset', /(?:^|\/)[^/]*homelab[^/]*\.(?:json|csv|ya?ml|xlsx?)$/i],
  ['workspace export or archive', /(?:^|\/)infrabinder[^/]*\.(?:json|zip)$|\.(?:tar|tgz|tar\.gz|bak)$/i],
  // AI-assistant instructions, plans and local tool state stay out of the public repository.
  ['AI assistant file', /(?:^|\/)(?:agents|claude|gemini)\.md$|(?:^|\/)\.(?:cursorrules|windsurfrules)$|^\.(?:claude|codex|cursor|aider[^/]*|continue|windsurf)\/|^docs\/superpowers\//i],
]
for (const { path } of files) {
  const match = privateFiles.find(([, pattern]) => pattern.test(path))
  if (match) findings.push({ path, reason: match[0] })
}

// --- Addresses and hostnames ----------------------------------------------

const privateAddress = /(?<![\d.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}(?!\.?\d)(?:\/\d{1,2})?/g
const privateBlocks = new Set(['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10'])
// Networks of the fictitious sample workspaces and input examples. Add one only for invented data.
const sampleNetworks = ['10.20.0.', '10.20.10.', '10.30.20.', '10.40.10.', '10.50.0.', '10.50.99.', '10.90.10.', '10.214.0.', '172.16.10.', '192.168.40.', '192.168.41.', '192.168.50.', '192.168.60.', '192.168.100.']
// The maintainer's own network, except the two addresses the sample data has always used.
const maintainerNetwork = ['192.168', '10.'].join('.')
const sampleExceptions = new Set(['1', '20'].map((host) => maintainerNetwork + host))

const isFixture = (path) => /\.test\.\w+$|(?:^|\/)testing\/|^scripts\/(?:.*browser-qa|browserQa\w+)\.mjs$|^scripts\/test-/.test(path)
const isSource = (path) => /^(?:server\/)?src\//.test(path)

function addressProblem(path, address) {
  if (privateBlocks.has(address)) return ''
  const host = address.split('/')[0]
  if (host.startsWith(maintainerNetwork)) return sampleExceptions.has(host) && (isSource(path) || isFixture(path)) ? '' : 'address in the private network of the maintainer'
  if (isFixture(path)) return ''
  if (isSource(path) && sampleNetworks.some((network) => host.startsWith(network))) return ''
  return isSource(path) ? 'private address outside the networks of the sample data' : 'private address in documentation or configuration'
}

const privateHostname = /\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:lan|local|internal|localdomain|home\.arpa|ts\.net)\b(?!\.\w)/gi
const maintainerHostname = /\b[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.itworx\.tech\b/gi
const publicHostnames = new Set(['infrabinder.itworx.tech', 'gitea.example.com'])

const forbiddenMarkers = [
  ['nuklear', 'rabbit.com'].join(''),
  ['homelab', 'InfrastructureData.ts'].join(''),
  ['homelab', 'LiveInventoryData.ts'].join(''),
  ['last validated on `', 'tower`'].join(''),
  ['nginx proxy manager host ', '47'].join(''),
  ['validated image: `infrabinder:', 'ba51f37`'].join(''),
]

for (const { path, text } of files) {
  if (text === null || path.endsWith('package-lock.json')) continue
  const report = (index, reason) => findings.push({ path, line: text.slice(0, index).split('\n').length, reason })
  for (const match of text.matchAll(privateAddress)) {
    const reason = addressProblem(path, match[0])
    if (reason) report(match.index, `${reason}: ${match[0]}`)
  }
  for (const match of text.matchAll(maintainerHostname)) {
    if (!publicHostnames.has(match[0].toLowerCase())) report(match.index, `private hostname: ${match[0]}`)
  }
  // In code `.local` and `.internal` are usually property names; sample data and all other files hold real text.
  if (!isFixture(path) && (!isSource(path) || path.startsWith('src/data/'))) {
    for (const match of text.matchAll(privateHostname)) report(match.index, `private hostname: ${match[0]}`)
  }
  const lowercase = text.toLowerCase()
  for (const marker of forbiddenMarkers) {
    const index = lowercase.indexOf(marker.toLowerCase())
    if (index >= 0) report(index, `private marker: ${marker}`)
  }
}

// --- The public demo is a permanent product requirement ---------------------

const source = (path) => files.find((file) => file.path === path)?.text ?? ''
if (!/^const allowDemoEntra = true$/m.test(source('server/src/config.ts'))) {
  findings.push({ path: 'server/src/config.ts', reason: 'the gateway must keep the public demo enabled' })
}
if (parseYaml(source('docker-compose.yml'))?.services?.infrabinder?.environment?.ALLOW_DEMO_ENTRA !== 'true') {
  findings.push({ path: 'docker-compose.yml', reason: 'Compose must keep the public demo enabled' })
}
if (!/^ALLOW_DEMO_ENTRA=true$/m.test(source('server/.env.example').replaceAll('\r\n', '\n'))) {
  findings.push({ path: 'server/.env.example', reason: 'the environment example must keep the public demo enabled' })
}

if (findings.length) {
  console.error(JSON.stringify({ status: 'failed', source: scanHead ? 'HEAD' : 'working-tree', findings }, null, 2))
  process.exit(1)
}
console.log(JSON.stringify({ status: 'passed', source: scanHead ? 'HEAD' : 'working-tree', filesChecked: files.length }, null, 2))
