import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const assetDirectory = join(process.cwd(), 'dist', 'assets')
const files = readdirSync(assetDirectory).map((name) => ({ name, bytes: statSync(join(assetDirectory, name)).size }))
const javascript = files.filter((file) => file.name.endsWith('.js'))
const styles = files.filter((file) => file.name.endsWith('.css'))
const totalJavaScript = javascript.reduce((sum, file) => sum + file.bytes, 0)
const totalCss = styles.reduce((sum, file) => sum + file.bytes, 0)
const main = javascript.find((file) => file.name.startsWith('index-'))
const failures = []
const warnings = []

if (!main || main.bytes > 450_000) failures.push(`Main application chunk exceeds 450 kB: ${main?.bytes ?? 'missing'}`)
if (totalJavaScript > 1_500_000) failures.push(`Total JavaScript exceeds 1.5 MB: ${totalJavaScript}`)
if (totalCss > 140_000) failures.push(`Total CSS exceeds 140 kB: ${totalCss}`)
if (main && main.bytes > 350_000) warnings.push(`Main application chunk is above the 350 kB growth threshold: ${main.bytes}`)
if (totalJavaScript > 1_250_000) warnings.push(`Total JavaScript is above the 1.25 MB growth threshold: ${totalJavaScript}`)
if (totalCss > 120_000) warnings.push(`Total CSS is above the 120 kB growth threshold: ${totalCss}`)
for (const file of javascript.filter((candidate) => !/^(index|vendor|react-vendor|data-seed)-/.test(candidate.name))) {
  if (file.bytes > 100_000) failures.push(`Route/feature chunk exceeds 100 kB: ${file.name} (${file.bytes})`)
}

if (failures.length) throw new Error(`Performance budget failed:\n- ${failures.join('\n- ')}`)
process.stdout.write(`${JSON.stringify({ status: 'passed', warnings, mainBytes: main.bytes, totalJavaScriptBytes: totalJavaScript, totalCssBytes: totalCss, javascriptChunks: javascript.length }, null, 2)}\n`)
