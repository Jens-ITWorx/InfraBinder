import type { SavedView } from '../../types'
import type { SearchResult } from '../../lib/workspaceTypes'

export type SearchObjectTypeFilter = SearchResult['type'] | 'All'

/** The parts of a saved view that the filter controls cannot show: several types or tags, renewals and network types. */
export type SavedViewExtras = Pick<SavedView['filters'], 'objectTypes' | 'tagIds' | 'renewalStates' | 'networkTypes'>

export function savedViewExtras({ objectTypes = [], tagIds = [], renewalStates, networkTypes }: SavedView['filters']): SavedViewExtras {
  return {
    ...(objectTypes.length > 1 && { objectTypes }),
    ...(tagIds.length > 1 && { tagIds }),
    ...(renewalStates?.length && { renewalStates }),
    ...(networkTypes?.length && { networkTypes }),
  }
}
