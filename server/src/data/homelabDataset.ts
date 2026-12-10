import { readFileSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../config.ts'
import type { LocalFirstData } from '../../../src/types/dataContracts.ts'

const MAX_HOMELAB_DATASET_BYTES = 10 * 1024 * 1024
const REPOSITORY_ROOT = fileURLToPath(new URL('../../../', import.meta.url))

export class HomelabDatasetUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'HomelabDatasetUnavailableError'
  }
}

function isInsideRepository(candidate: string): boolean {
  const pathFromRepository = relative(REPOSITORY_ROOT, candidate)
  return pathFromRepository === '' || (!pathFromRepository.startsWith('..') && !isAbsolute(pathFromRepository))
}

function validateDataset(value: unknown): Partial<LocalFirstData> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HomelabDatasetUnavailableError('The private Homelab dataset must be a JSON object')
  }
  const dataset = value as Record<string, unknown>
  for (const [collection, records] of Object.entries(dataset)) {
    if (!Array.isArray(records)) {
      throw new HomelabDatasetUnavailableError(`Homelab collection "${collection}" must be an array`)
    }
    for (const record of records) {
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new HomelabDatasetUnavailableError(`Homelab collection "${collection}" contains an invalid record`)
      }
      const workspaceId = (record as Record<string, unknown>).workspaceId
      if (workspaceId !== undefined && workspaceId !== config.access.homelabWorkspaceId) {
        throw new HomelabDatasetUnavailableError(`Homelab collection "${collection}" crosses the protected workspace boundary`)
      }
    }
  }
  const workspaces = dataset.workspaces
  if (!Array.isArray(workspaces) || workspaces.length !== 1 || (workspaces[0] as Record<string, unknown>)?.id !== config.access.homelabWorkspaceId) {
    throw new HomelabDatasetUnavailableError('The private dataset must contain exactly the protected Homelab workspace')
  }
  return dataset as Partial<LocalFirstData>
}

/** Load the protected Homelab dataset from an operator-managed file outside the repository. */
export function buildHomelabDataset(): Partial<LocalFirstData> {
  if (!config.homelabDatasetPath) {
    throw new HomelabDatasetUnavailableError('HOMELAB_DATASET_PATH is not configured')
  }
  const datasetPath = resolve(config.homelabDatasetPath)
  if (isInsideRepository(datasetPath)) {
    throw new HomelabDatasetUnavailableError('HOMELAB_DATASET_PATH must point outside the application repository')
  }
  try {
    const stats = statSync(datasetPath)
    if (!stats.isFile() || stats.size > MAX_HOMELAB_DATASET_BYTES) {
      throw new HomelabDatasetUnavailableError('The private Homelab dataset is missing or exceeds 10 MiB')
    }
    return validateDataset(JSON.parse(readFileSync(datasetPath, 'utf8')))
  } catch (error) {
    if (error instanceof HomelabDatasetUnavailableError) throw error
    throw new HomelabDatasetUnavailableError('The private Homelab dataset could not be loaded')
  }
}
