import type { Template } from '../types'
import type { LocalFirstData } from '../types/dataContracts'

type TemplateRenderOptions = {
  workspaceId: string
  scope: string
  scopeId?: string
  generatedAt: string
}

const allowedPlaceholders = new Set([
  'workspace.name',
  'workspace.type',
  'generatedAt',
  'asset.name',
  'asset.assetTag',
  'asset.ipAddress',
  'asset.assetType',
  'asset.brand',
  'asset.model',
  'service.name',
  'service.purpose',
  'service.criticality',
  'procedure.title',
  'procedure.category',
  'location.name',
  'location.type',
  'vendor.name',
  'vendor.website',
  'review.status',
])

/** A template without listed scopes fits every scope. */
export const templateSupportsScope = (template: Template, scope: string) => {
  const scopes = template.content.markdownDocument?.supportedScopes ?? []
  return !scopes.length || scopes.includes(scope)
}

const htmlOrScript = /<\/?[a-z][\s\S]*>|javascript:/i
const placeholderPattern = /\{\{\s*([^}]+?)\s*\}\}/g

export function validateMarkdownDocumentTemplate(body: string) {
  const errors: string[] = []
  const placeholders = [...body.matchAll(placeholderPattern)].map((match) => match[1].trim())
  if (htmlOrScript.test(body)) errors.push('HTML/script content is not allowed in Markdown document templates.')
  placeholders.forEach((placeholder) => {
    if (!allowedPlaceholders.has(placeholder)) errors.push(`Unsupported placeholder: ${placeholder}`)
  })
  return { errors, placeholders }
}

export function renderMarkdownDocumentTemplate(data: LocalFirstData, template: Template, options: TemplateRenderOptions) {
  const body = template.content.markdownDocument?.body
  if (!body) throw new Error('Markdown document template has no body')
  const validation = validateMarkdownDocumentTemplate(body)
  if (validation.errors.length) throw new Error(validation.errors[0])

  const workspace = data.workspaces.find((item) => item.id === options.workspaceId)
  if (!workspace) throw new Error('Workspace not found')
  const asset = data.assets.find((item) => item.id === options.scopeId && item.workspaceId === options.workspaceId)
  const service = data.services.find((item) => item.id === options.scopeId && item.workspaceId === options.workspaceId)
  const procedure = data.procedures.find((item) => item.id === options.scopeId && item.workspaceId === options.workspaceId)
  const location = data.locations.find((item) => item.id === options.scopeId && item.workspaceId === options.workspaceId)
  const vendor = data.vendors.find((item) => item.id === options.scopeId && item.workspaceId === options.workspaceId)

  const values: Record<string, unknown> = {
    'workspace.name': workspace.name,
    'workspace.type': workspace.type,
    generatedAt: options.generatedAt,
    'asset.name': asset?.name,
    'asset.assetTag': asset?.assetTag,
    'asset.ipAddress': asset?.ipAddress,
    'asset.assetType': asset?.assetType,
    'asset.brand': asset?.brand,
    'asset.model': asset?.model,
    'service.name': service?.name,
    'service.purpose': service?.purpose,
    'service.criticality': service?.criticality,
    'procedure.title': procedure?.title,
    'procedure.category': procedure?.category,
    'location.name': location?.name,
    'location.type': location?.type,
    'vendor.name': vendor?.name,
    'vendor.website': vendor?.website,
    'review.status': asset?.reviewStatus ?? service?.reviewStatus ?? procedure?.reviewStatus ?? location?.reviewStatus ?? vendor?.reviewStatus ?? 'unknown',
  }

  return body.replace(placeholderPattern, (_match, key: string) => String(values[key.trim()] ?? ''))
}
