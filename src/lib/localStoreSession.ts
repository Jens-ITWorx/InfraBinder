import type { LocalFirstData } from '../types/dataContracts'
import type { createRepository } from './repositoryStore'
import { mergeLocalChanges } from './storeMerge'

type Repository = ReturnType<typeof createRepository>

/**
 * Owns the data one tab works with: `state` is what the user sees, `base` is
 * the last copy known to be stored. Saves run one at a time, and anything that
 * was computed from an older copy is merged instead of written over newer work.
 */
export function createLocalStoreSession(
  repository: Repository,
  onChange: (data: LocalFirstData) => void,
  onStored: () => void = () => undefined,
) {
  let state: LocalFirstData
  let base: LocalFirstData
  let queue: Promise<unknown> = Promise.resolve()

  const enqueue = <T>(job: () => Promise<T>) => {
    const result = queue.catch(() => undefined).then(job)
    queue = result
    return result
  }

  const show = (next: LocalFirstData) => {
    if (next === state) return
    state = next
    onChange(next)
  }

  /** `from` is the copy that `stored` was derived from. */
  const adopt = (from: LocalFirstData, stored: LocalFirstData) => {
    base = stored
    show(state === from ? stored : mergeLocalChanges(from, state, stored))
  }

  const save = () => enqueue(async () => {
    if (state === base) return
    const mine = state
    adopt(mine, await repository.commitChanges(base, mine))
    onStored()
  })

  /** Takes over what is stored, by this tab or another one, and keeps unsaved work. */
  const load = () => enqueue(async () => {
    const previous = base
    adopt(previous, await repository.loadAllData())
    return state
  })

  return {
    load,
    current: () => state,
    hasUnsavedChanges: () => state !== base,
    /** Applies `next`, which the caller derived from `from`, and resolves once it is stored. */
    change(from: LocalFirstData, next: LocalFirstData) {
      show(from === state ? next : mergeLocalChanges(from, next, state))
      return save()
    },
    retry: save,
    applyServedWorkspace: (workspaceId: string, dataset: Partial<LocalFirstData>) => enqueue(async () => {
      const mine = state
      adopt(mine, await repository.applyWorkspaceDataset(mine, workspaceId, dataset, base))
      onStored()
    }),
    localWorkspaceEdits: (workspaceId: string) => repository.countLocalWorkspaceEdits(state, workspaceId),
  }
}

export type LocalStoreSession = ReturnType<typeof createLocalStoreSession>
