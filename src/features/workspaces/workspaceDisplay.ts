import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'

export function buildPortfolioInventory(data: LocalFirstData, workspaces: Workspace[]) {
  const totals = { siteCount: 0, userCount: 0, assetCount: 0, serviceCount: 0 }
  const countsByWorkspace = new Map(workspaces.map((workspace) => [workspace.id, { ...totals }]))
  const collections = [
    ['siteCount', data.sites],
    ['userCount', data.users],
    ['assetCount', data.assets],
    ['serviceCount', data.services],
  ] as const
  for (const [key, records] of collections) {
    for (const record of records) {
      const counts = countsByWorkspace.get(record.workspaceId)
      if (!record.archivedAt && counts) {
        counts[key]++
        totals[key]++
      }
    }
  }
  return { countsByWorkspace, totals }
}

export function workspaceCardDisplay(workspace: Workspace) {
  if (workspace.type !== 'demo') {
    return {
      name: workspace.name,
      typeLabel: `${capitalize(workspace.type)} workspace`,
      supportLevel: workspace.supportLevel,
      description: workspace.description,
      attentionSummary: workspace.attentionSummary,
    }
  }

  return {
    name: workspace.name === 'Sample MSP' ? 'MSP Operations' : workspace.name,
    typeLabel: 'Customer workspace',
    supportLevel: workspace.supportLevel === 'Sample Data Only' ? 'Internal Reference' : workspace.supportLevel,
    description: workspace.description.includes('sample')
      ? 'Preconfigured MSP-style workspace for reusable support documentation patterns, procedures and handover structure.'
      : workspace.description,
    attentionSummary: workspace.attentionSummary.includes('Test adding')
      ? 'Review starter procedures and linked known issues before using this workspace as an operational reference.'
      : workspace.attentionSummary,
  }
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
