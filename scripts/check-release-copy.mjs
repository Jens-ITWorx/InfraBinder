import { readFileSync } from 'node:fs'

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'))
const version = packageJson.version

const checks = [
  {
    name: 'src/lib/release.ts APP_VERSION matches package.json',
    path: 'src/lib/release.ts',
    expected: `APP_VERSION = '${version}'`,
  },
  {
    name: 'README status mentions current release',
    path: 'README.md',
    expected: `InfraBinder v${version}`,
  },
  {
    name: 'CHANGELOG contains current release entry',
    path: 'CHANGELOG.md',
    expected: `## ${version}`,
  },
  {
    name: 'README verification section documents forms matrix QA',
    path: 'README.md',
    expected: 'npm run qa:forms-matrix',
  },
]

const failed = checks.filter((check) => !readFileSync(check.path, 'utf8').includes(check.expected))

if (failed.length) {
  console.error(JSON.stringify({ status: 'failed', version, failed }, null, 2))
  process.exit(1)
}

console.log(JSON.stringify({
  status: 'passed',
  version,
  releaseLabel: `InfraBinder v${version}`,
  checks: checks.map((check) => check.name),
}, null, 2))
