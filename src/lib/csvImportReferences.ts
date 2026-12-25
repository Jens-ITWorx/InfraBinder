import type { Location, Site } from '../types'

type Named = {
  id: string
  workspaceId: string
  archivedAt?: string
  name?: string
  displayName?: string
  title?: string
  assetTag?: string
  username?: string
  email?: string
  cidr?: string
  portLabel?: string
}

export type ImportPlace = { site: string; siteId: string; location: string; locationId: string }

export function splitImportList(value: string) {
  return value.split(/[;|]/).map((item) => item.trim()).filter(Boolean)
}

/** Resolves an id or name inside the workspace. What cannot be resolved becomes a warning, never a silent gap. */
export function importReference<T extends Named>(items: T[], workspaceId: string, label: string, value: string, warnings: string[], outcome = '; the row is imported without it.') {
  const wanted = normalize(value)
  if (!wanted) return ''
  const scoped = items.filter((item) => item.workspaceId === workspaceId && !item.archivedAt)
  const byId = scoped.find((item) => normalize(item.id) === wanted)
  if (byId) return byId.id
  const matches = scoped.filter((item) =>
    [item.name, item.displayName, item.title, item.assetTag, item.username, item.email, item.cidr, item.portLabel].some((candidate) => normalize(candidate) === wanted))
  if (matches.length === 1) return matches[0].id
  warnings.push(matches.length
    ? `${label} "${value}" matches ${matches.length} records in this workspace${outcome}`
    : `${label} "${value}" is not documented in this workspace${outcome}`)
  return ''
}

export function importReferences<T extends Named>(items: T[], workspaceId: string, label: string, values: string, warnings: string[]) {
  const ids = splitImportList(values).map((value) => importReference(items, workspaceId, label, value, warnings)).filter(Boolean)
  return [...new Set(ids)]
}

/** Exports carry the id and the name: the id works in the same workspace, the name in any other. */
export function importPlace(data: { sites: Site[]; locations: Location[] }, workspaceId: string, place: ImportPlace, warnings: string[]) {
  const siteId = importByIdOrName(data.sites, workspaceId, 'Site', place.siteId, place.site, warnings)
  const locations = siteId ? data.locations.filter((location) => location.siteId === siteId) : data.locations
  return { siteId, locationId: importByIdOrName(locations, workspaceId, 'Location', place.locationId, place.location, warnings) }
}

/** A location cannot exist without its site, so a site that cannot be resolved is an error here. */
export function importRequiredSite(sites: Site[], workspaceId: string, place: Pick<ImportPlace, 'site' | 'siteId'>, errors: Record<string, string>) {
  const problems: string[] = []
  const siteId = importByIdOrName(sites, workspaceId, 'Site', place.siteId, place.site, problems, '; a location needs one documented site.')
  if (!siteId) errors.siteId = problems[0] ?? 'A location needs a site. Add a site column with a site of this workspace.'
  return siteId
}

function importByIdOrName<T extends Named>(items: T[], workspaceId: string, label: string, id: string, name: string, warnings: string[], outcome?: string) {
  return (id && importReference(items, workspaceId, label, id, name ? [] : warnings, outcome)) || importReference(items, workspaceId, label, name, warnings, outcome)
}

export function uniqueImportId(taken: Set<string>, base: string) {
  let id = base
  for (let index = 2; taken.has(id); index += 1) id = `${base}-${index}`
  taken.add(id)
  return id
}

/** Our own exports write these words where a link is missing. */
const emptyWords = new Set(['none', 'none linked', 'not linked', 'not documented', 'unlinked switch', 'n/a', '-'])

/** The text of a cell in lower case, or nothing when it only says that nothing is documented. */
export function normalize(value: string | undefined) {
  const text = (value ?? '').trim().toLowerCase()
  return emptyWords.has(text) ? '' : text
}
