import { clickButton, isReachable, resolveBrowserExecutable, stopServer, waitForServer } from './browserQaHelpers.mjs'
import { createBrowserQaSession, openSeededInfraBinder, relevantConsoleMessages, openPrimaryWorkspace } from './browserQaScenarios.mjs'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const preferredUrl = process.env.QA_BASE_URL
const executablePath = resolveBrowserExecutable()

let server
let baseUrl = preferredUrl
if (!baseUrl) {
  baseUrl = 'http://127.0.0.1:5192/'
  server = spawnCommand('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5192', '--strictPort'], {
    cwd: resolve('.'),
    shell: true,
    stdio: 'pipe',
  })
  baseUrl = await waitForServer(['http://127.0.0.1:5192/'])
} else if (!(await isReachable(baseUrl))) {
  throw new Error(`QA_BASE_URL is not reachable: ${baseUrl}`)
}

const { browser, page, consoleMessages } = await createBrowserQaSession({ baseUrl, executablePath })

const moduleGroups = [
  { group: 'Main', items: ['Field Mode'] },
  { group: 'Infrastructure', items: ['Assets', 'Sites & Locations', 'Network', 'Services'] },
  { group: 'Knowledge', items: ['People & Access', 'Procedures', 'Known Issues', 'Vendors & Renewals'] },
  { group: 'Documents', items: ['All Documents', 'Create Document', 'Capture Inbox', 'Review Queue'] },
  { group: 'Tools & Settings', items: ['Assistant', 'Documentation Packs', 'Templates', 'Archived Items', 'Settings', 'Import / Export'] },
]

try {
  await openSeededInfraBinder(page, baseUrl)
  await openPrimaryWorkspace(page, null)

  const failures = []
  failures.push(...await scanCurrentPage(page, 'dashboard'))
  for (const { group, items } of moduleGroups) {
    if (group !== 'Main') await clickButton(page, group)
    for (const moduleName of items) {
      await clickButton(page, moduleName)
      await page.waitForTimeout(50)
      failures.push(...await scanCurrentPage(page, moduleName))
    }
  }

  await verifyDialogs(page, failures)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Open navigation').click()
  failures.push(...await scanCurrentPage(page, 'mobile navigation'))

  const relevantLogs = relevantConsoleMessages(consoleMessages)
  if (relevantLogs.length) failures.push(`Console errors/warnings found: ${JSON.stringify(relevantLogs)}`)

  if (failures.length) {
    throw new Error(`Accessibility QA failed:\n${failures.slice(0, 80).join('\n')}${failures.length > 80 ? `\n...and ${failures.length - 80} more` : ''}`)
  }

  console.log(JSON.stringify({
    status: 'passed',
    baseUrl,
    executablePath,
    modulesScanned: moduleGroups.reduce((total, group) => total + group.items.length, 0) + 2,
    accessibleNames: 'passed',
    formLabels: 'passed',
    duplicateIds: 'passed',
    dialogSemantics: 'passed',
    interactiveContrast: 'passed',
  }, null, 2))
} finally {
  await browser.close()
  if (server) await stopServer(server)
}

async function verifyDialogs(page, failures) {
  await page.setViewportSize({ width: 390, height: 844 })
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Quick capture' }).waitFor({ state: 'visible', timeout: 10_000 })
  failures.push(...await scanCurrentPage(page, 'quick capture dialog', 'dialog[open]'))
  await page.getByLabel('Close quick capture').click()
  await page.getByRole('dialog', { name: 'Quick capture' }).waitFor({ state: 'hidden', timeout: 10_000 })

  await page.setViewportSize({ width: 1440, height: 900 })
  await clickButton(page, 'Assets')
  await clickButton(page, 'Add')
  await page.getByRole('dialog', { name: 'Create asset' }).waitFor({ state: 'visible', timeout: 10_000 })
  failures.push(...await scanCurrentPage(page, 'asset editor dialog', 'dialog[open]'))
  await clickButton(page, 'Cancel')
  await page.getByTestId('entity-editor-dialog').waitFor({ state: 'hidden', timeout: 10_000 })
}

async function scanCurrentPage(page, contextLabel, rootSelector = '') {
  return page.evaluate(({ label, rootSelector }) => {
    const failures = []
    const roots = rootSelector ? Array.from(document.querySelectorAll(rootSelector)) : [document]
    const candidates = (selector) => roots.flatMap((root) => Array.from(root.querySelectorAll(selector)))
    const visible = (element) => {
      const style = window.getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0
    }
    const text = (element) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()
    const byId = (id) => id ? document.getElementById(id) : null
    const nameFrom = (element) => {
      const labelledBy = element.getAttribute('aria-labelledby')
      if (labelledBy) {
        const value = labelledBy.split(/\s+/).map((id) => text(byId(id))).filter(Boolean).join(' ').trim()
        if (value) return value
      }
      const aria = element.getAttribute('aria-label')?.trim()
      if (aria) return aria
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
        if (element.labels?.length) return Array.from(element.labels).map((item) => text(item)).filter(Boolean).join(' ').trim()
        if (element.id) {
          const labelElement = document.querySelector(`label[for="${CSS.escape(element.id)}"]`)
          if (labelElement) return text(labelElement)
        }
      }
      const title = element.getAttribute('title')?.trim()
      if (title) return title
      return text(element)
    }
    const descriptor = (element) => {
      const tag = element.tagName.toLowerCase()
      const id = element.id ? `#${element.id}` : ''
      const testId = element.getAttribute('data-testid') ? `[data-testid="${element.getAttribute('data-testid')}"]` : ''
      const className = typeof element.className === 'string' && element.className ? `.${element.className.split(/\s+/).slice(0, 3).join('.')}` : ''
      return `${tag}${id}${testId}${className}`
    }
    const ids = new Map()
    candidates('[id]').forEach((element) => {
      ids.set(element.id, [...(ids.get(element.id) ?? []), element])
    })
    ids.forEach((elements, id) => {
      if (id && elements.length > 1 && elements.some(visible)) failures.push(`${label}: duplicate visible id "${id}"`)
    })

    candidates('button, a[href], input, select, textarea, [role="button"], [role="combobox"], [role="menuitem"]').forEach((element) => {
      if (!visible(element) || element.getAttribute('aria-hidden') === 'true') return
      if (element instanceof HTMLInputElement && element.type === 'hidden') return
      if (!nameFrom(element)) failures.push(`${label}: interactive control has no accessible name: ${descriptor(element)}`)
    })

    candidates('input, select, textarea').forEach((element) => {
      if (!visible(element) || element.getAttribute('aria-hidden') === 'true') return
      if (element instanceof HTMLInputElement && element.type === 'hidden') return
      if (!nameFrom(element)) failures.push(`${label}: form control has no label: ${descriptor(element)}`)
    })

    candidates('dialog, [role="dialog"]').forEach((element) => {
      if (!visible(element)) return
      if (!element.matches('dialog:modal') && element.getAttribute('aria-modal') !== 'true') failures.push(`${label}: dialog missing aria-modal=true: ${descriptor(element)}`)
      if (!nameFrom(element)) failures.push(`${label}: dialog has no accessible name: ${descriptor(element)}`)
    })

    candidates('button, a[href], label, input, select, textarea, [role="button"]').forEach((element) => {
      if (!visible(element) || element.hasAttribute('disabled')) return
      const nodeText = nameFrom(element)
      if (!nodeText || nodeText.length < 2) return
      const ratio = contrastRatio(element)
      if (ratio !== undefined && ratio < 3) failures.push(`${label}: low interactive contrast ${ratio.toFixed(2)} for "${nodeText.slice(0, 60)}" at ${descriptor(element)}`)
    })

    return failures

    function contrastRatio(element) {
      const fg = parseCssColor(window.getComputedStyle(element).color)
      const bg = effectiveBackground(element)
      if (!fg || !bg) return undefined
      const lighter = Math.max(relativeLuminance(fg), relativeLuminance(bg))
      const darker = Math.min(relativeLuminance(fg), relativeLuminance(bg))
      return (lighter + 0.05) / (darker + 0.05)
    }
    function effectiveBackground(element) {
      let current = element
      while (current && current instanceof Element) {
        const style = window.getComputedStyle(current)
        if (style.backgroundImage && style.backgroundImage !== 'none') return undefined
        const backgroundColor = style.backgroundColor
        const color = parseCssColor(backgroundColor)
        if (color && color.a > 0.95) return color
        if (backgroundColor && !/rgba?\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\)|transparent/i.test(backgroundColor) && !color) return undefined
        current = current.parentElement
      }
      return { r: 255, g: 255, b: 255, a: 1 }
    }
    function parseCssColor(value) {
      const match = value.match(/rgba?\(([^)]+)\)/)
      if (!match) return undefined
      const parts = match[1].split(',').map((part) => Number(part.trim()))
      if (parts.length < 3 || parts.some((part) => Number.isNaN(part))) return undefined
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 }
    }
    function relativeLuminance(color) {
      const srgb = [color.r, color.g, color.b].map((part) => {
        const value = part / 255
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2]
    }
  }, { label: contextLabel, rootSelector })
}

function spawnCommand(command, args, options) {
  if (process.platform === 'win32') return spawn('cmd.exe', ['/c', command, ...args], options)
  return spawn(command, args, options)
}
