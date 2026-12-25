import { readFileSync, readdirSync } from 'node:fs'

const scriptsDir = new URL('.', import.meta.url)
const files = readdirSync(scriptsDir).filter((file) => file.endsWith('browser-qa.mjs'))

const forbiddenPatterns = [
  { pattern: /import\s+\{\s*chromium\s*\}\s+from\s+'playwright-core'/, label: 'local Playwright Chromium import' },
  { pattern: /\bconst\s+chromeCandidates\b/, label: 'local Chrome candidate list' },
  { pattern: /\bconst\s+browser\s+=\s+await\s+chromium\.launch\b/, label: 'local browser session setup' },
  { pattern: /\bconst\s+consoleMessages\s+=\s+\[\]/, label: 'local console capture setup' },
  { pattern: /page\.on\('console'/, label: 'local console listener setup' },
  { pattern: /page\.goto\(baseUrl,\s*\{\s*waitUntil:\s*'domcontentloaded'\s*\}\)[\s\S]{0,220}resetLocalData\(page\)/, label: 'local seeded app reset flow' },
  { pattern: /\bconst\s+relevantLogs\s+=\s+consoleMessages\.filter\b/, label: 'local console filtering' },
  { pattern: /\basync\s+function\s+isReachable\b/, label: 'local isReachable helper' },
  { pattern: /\basync\s+function\s+waitForServer\b/, label: 'local waitForServer helper' },
  { pattern: /\basync\s+function\s+resetLocalData\b/, label: 'local resetLocalData helper' },
  { pattern: /\basync\s+function\s+clickButton\b/, label: 'local clickButton helper' },
  { pattern: /\basync\s+function\s+expectVisibleText\b/, label: 'local expectVisibleText helper' },
  { pattern: /\basync\s+function\s+expectAnyVisibleText\b/, label: 'local expectAnyVisibleText helper' },
  { pattern: /\basync\s+function\s+hasHorizontalOverflow\b/, label: 'local hasHorizontalOverflow helper' },
  { pattern: /\basync\s+function\s+stopServer\b/, label: 'local stopServer helper' },
  { pattern: /\basync\s+function\s+setImportText\b/, label: 'local import textarea page object' },
  { pattern: /\basync\s+function\s+openCommandPaletteItem\b/, label: 'local command palette page object' },
  { pattern: /locator\('header select[^']*'\)\.selectOption/, label: 'workspace switch that does not wait; use switchWorkspace' },
  { pattern: /waitForEvent\('download'/, label: 'local download wait; use awaitDownload' },
  { pattern: /\bserver\.kill\s*\(/, label: 'direct server.kill call' },
]

const allowedLocalDownloadHelper = 'export-artifacts-browser-qa.mjs'
const findings = []

for (const file of files) {
  const source = readFileSync(new URL(file, scriptsDir), 'utf8')

  for (const { pattern, label } of forbiddenPatterns) {
    if (pattern.test(source)) {
      findings.push(`${file}: ${label}`)
    }
  }

  if (/\basync\s+function\s+downloadFromButton\b/.test(source) && file !== allowedLocalDownloadHelper) {
    findings.push(`${file}: local downloadFromButton helper`)
  }
}

if (findings.length > 0) {
  console.error('Browser QA helper duplication detected. Import shared helpers from scripts/browserQaHelpers.mjs instead:')
  for (const finding of findings) console.error(`- ${finding}`)
  process.exit(1)
}

console.log(JSON.stringify({ status: 'passed', checkedFiles: files.length }, null, 2))
