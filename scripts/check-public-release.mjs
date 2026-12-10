import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'

const scanHead = process.argv.includes('--head')
const trackedFiles = execFileSync('git', scanHead
  ? ['ls-tree', '-r', '--name-only', '-z', 'HEAD']
  : ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter((path) => path && (scanHead || existsSync(path)))

const forbiddenPaths = trackedFiles.filter((path) => {
  const normalized = path.replaceAll('\\', '/')
  const basename = normalized.split('/').at(-1) ?? ''
  return normalized.startsWith('data/')
    || normalized.startsWith('server/data/')
    || normalized.startsWith('artifacts/')
    || normalized.startsWith('qa-artifacts/')
    || (basename.startsWith('.env') && !basename.endsWith('.example'))
    || /\.(?:sqlite|db)(?:-|$)/i.test(basename)
    // AI-assistant instructions, plans and local tool state stay out of the public repository.
    || ['agents.md', 'claude.md', 'gemini.md', '.cursorrules', '.windsurfrules'].includes(basename.toLowerCase())
    || /^(?:\.claude|\.codex|\.cursor|\.aider[^/]*|\.continue|\.windsurf)\//i.test(normalized)
    || normalized.startsWith('docs/superpowers/')
})

const forbiddenMarkers = [
  ['192.168.10', '.150'].join(''),
  ['nuklear', 'rabbit.com'].join(''),
  ['homelab', 'InfrastructureData.ts'].join(''),
  ['homelab', 'LiveInventoryData.ts'].join(''),
  ['last validated on `', 'tower`'].join(''),
  ['nginx proxy manager host ', '47'].join(''),
  ['validated image: `infrabinder:', 'ba51f37`'].join(''),
]

const markerHits = []
// Screen all immutable blobs with one Git process. Read only matching text
// files to report the exact marker, keeping release builds practical on Windows.
function headCandidates() {
  const result = spawnSync('git', ['grep', '-I', '-i', '-F', '-l', '-z', ...forbiddenMarkers.flatMap((marker) => ['-e', marker]), 'HEAD', '--'], { encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status === 1) return []
  if (result.status !== 0) throw new Error(result.stderr || 'Could not inspect release sources')
  return result.stdout.split('\0').filter(Boolean).map((path) => path.slice('HEAD:'.length))
}
for (const path of scanHead ? headCandidates() : trackedFiles) {
  const size = scanHead
    ? Number(execFileSync('git', ['cat-file', '-s', `HEAD:${path}`], { encoding: 'utf8' }))
    : statSync(path).size
  if (size > 2 * 1024 * 1024) continue
  const content = scanHead
    ? execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'buffer', maxBuffer: 3 * 1024 * 1024 })
    : readFileSync(path)
  if (content.length > 2 * 1024 * 1024) continue
  if (content.includes(0)) continue
  const text = content.toString('utf8').toLowerCase()
  for (const marker of forbiddenMarkers) {
    if (text.includes(marker.toLowerCase())) markerHits.push({ path, marker })
  }
}

const invariantFailures = []
const sourceText = (path) => scanHead
  ? execFileSync('git', ['show', `HEAD:${path}`], { encoding: 'utf8' })
  : readFileSync(path, 'utf8')
const configSource = sourceText('server/src/config.ts')
const composeSource = sourceText('docker-compose.yml')
const exampleSource = sourceText('server/.env.example')
if (!configSource.includes('const allowDemoEntra = true')) invariantFailures.push('server config must keep the public demo enabled')
if (!composeSource.includes('ALLOW_DEMO_ENTRA: "true"')) invariantFailures.push('Compose must keep the public demo enabled')
if (!exampleSource.includes('ALLOW_DEMO_ENTRA=true')) invariantFailures.push('environment example must keep the public demo enabled')

if (forbiddenPaths.length || markerHits.length || invariantFailures.length) {
  console.error(JSON.stringify({ status: 'failed', forbiddenPaths, markerHits, invariantFailures }, null, 2))
  process.exit(1)
}

console.log(JSON.stringify({ status: 'passed', source: scanHead ? 'HEAD' : 'working-tree', filesChecked: trackedFiles.length }, null, 2))
