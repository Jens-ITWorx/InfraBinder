/** Who the text is for. It changes the health summary and the document rewrite. */
export const assistantTones = ['internal', 'customer-facing', 'handover', 'executive summary'] as const
export type AssistantTone = typeof assistantTones[number]

export type AssistantWorkspaceSummary = {
  workspaceId: string
  workspaceName: string
  counts: {
    assets: number
    services: number
    procedures: number
    knownIssues: number
    captures: number
    missingInfo: number
    reviewActions: number
  }
  nextActions: string[]
  /** Documentation health, 0-100. */
  score: number
}
