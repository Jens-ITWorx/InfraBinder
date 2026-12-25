import type { AttachmentLinkedObjectType } from '../types'
import type { EntityCollection, LocalFirstData } from '../types/dataContracts'

type StoredRecord = Record<string, unknown> & { id: string; workspaceId?: string }

/** Records that have no meaning without the record they belong to. */
const children: Partial<Record<EntityCollection, Array<{ collection: EntityCollection; field: string }>>> = {
  sites: [{ collection: 'locations', field: 'siteId' }],
  procedures: [{ collection: 'procedureRuns', field: 'procedureId' }],
  racks: [{ collection: 'rackUnits', field: 'rackId' }],
  documents: [{ collection: 'documentVersions', field: 'documentId' }],
}

const attachmentTypes: Partial<Record<EntityCollection, AttachmentLinkedObjectType>> = {
  sites: 'site', locations: 'location', assets: 'asset', users: 'user', services: 'service', procedures: 'procedure', knownIssues: 'knownIssue',
  captureNotes: 'captureNote', documents: 'document', vendors: 'vendor', licenses: 'license', contracts: 'contract', networkObjects: 'networkObject', racks: 'rack',
}

const labels: Partial<Record<EntityCollection, [string, string]>> = {
  sites: ['site', 'sites'], locations: ['location', 'locations'], assets: ['asset', 'assets'], users: ['user', 'users'], services: ['service', 'services'],
  procedures: ['procedure', 'procedures'], procedureRuns: ['procedure run', 'procedure runs'], commandSnippets: ['command snippet', 'command snippets'],
  knownIssues: ['known issue', 'known issues'], vendors: ['vendor', 'vendors'], licenses: ['license', 'licenses'], contracts: ['contract', 'contracts'],
  networkObjects: ['network object', 'network objects'], ipAddressRecords: ['IP address record', 'IP address records'], racks: ['rack', 'racks'],
  rackUnits: ['rack unit', 'rack units'], captureNotes: ['capture note', 'capture notes'], attachments: ['attachment', 'attachments'],
  documentVersions: ['document version', 'document versions'],
}

/** Removes the record and everything that belongs to it. Links elsewhere are cleaned when the data is stored. */
export function deleteRecord(data: LocalFirstData, collection: EntityCollection, id: string): LocalFirstData {
  const next = { ...data } as unknown as Record<string, StoredRecord[]>
  for (const [name, ids] of removedRecords(data, collection, id)) next[name] = next[name].filter((item) => !ids.has(item.id))
  return next as unknown as LocalFirstData
}

/** Sentences for the confirmation: what disappears with the record, and which records lose a link to it. */
export function deletionConsequences(data: LocalFirstData, collection: EntityCollection, id: string): string[] {
  const removed = removedRecords(data, collection, id)
  const workspaceId = records(data, collection).find((item) => item.id === id)?.workspaceId
  const gone = new Set([...removed.values()].flatMap((ids) => [...ids]))
  const also: string[] = []
  const unlinked: string[] = []
  for (const name of Object.keys(labels) as EntityCollection[]) {
    const own = removed.get(name)
    count(also, name, (own?.size ?? 0) - (name === collection ? 1 : 0))
    count(unlinked, name, records(data, name).filter((item) => item.workspaceId === workspaceId && !own?.has(item.id) && refersTo(item, gone)).length)
  }
  return [
    ...(also.length ? [`Also deleted: ${also.join(', ')}.`] : []),
    ...(unlinked.length ? [`Links are removed from: ${unlinked.join(', ')}.`] : []),
  ]
}

export function deleteWorkspaceRecords(data: LocalFirstData, workspaceId: string): LocalFirstData {
  return Object.fromEntries(Object.entries(data).map(([name, items]) => [
    name,
    !Array.isArray(items) || name === 'templates' ? items
      : (items as unknown as StoredRecord[]).filter((item) => (name === 'workspaces' ? item.id : item.workspaceId) !== workspaceId),
  ])) as unknown as LocalFirstData
}

function removedRecords(data: LocalFirstData, collection: EntityCollection, id: string) {
  const removed = new Map<EntityCollection, Set<string>>()
  const remove = (name: EntityCollection, record: StoredRecord) => {
    removed.set(name, (removed.get(name) ?? new Set()).add(record.id))
    for (const child of children[name] ?? []) {
      records(data, child.collection)
        .filter((item) => item.workspaceId === record.workspaceId && item[child.field] === record.id)
        .forEach((item) => remove(child.collection, item))
    }
    records(data, 'attachments')
      .filter((item) => item.workspaceId === record.workspaceId && item.linkedObjectType === attachmentTypes[name] && item.linkedObjectId === record.id)
      .forEach((item) => remove('attachments', item))
  }
  const record = records(data, collection).find((item) => item.id === id)
  if (record) remove(collection, record)
  return removed
}

function records(data: LocalFirstData, collection: EntityCollection) {
  return (data[collection] ?? []) as unknown as StoredRecord[]
}

function refersTo(item: StoredRecord, ids: Set<string>) {
  return Object.entries(item).some(([field, value]) => /.Ids?$/.test(field) && !field.startsWith('derived')
    && (Array.isArray(value) ? value.some((entry) => ids.has(entry)) : ids.has(value as string)))
}

function count(list: string[], collection: EntityCollection, amount: number) {
  if (amount > 0) list.push(`${amount} ${labels[collection]![amount === 1 ? 0 : 1]}`)
}
