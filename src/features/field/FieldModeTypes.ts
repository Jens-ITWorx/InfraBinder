import type { Asset, Location, Procedure } from '../../types'

export type FieldTarget =
  | { type: 'asset'; item: Asset }
  | { type: 'procedure'; item: Procedure }
  | { type: 'location'; item: Location }

export function fieldTargetName({ item }: FieldTarget) {
  return 'title' in item ? item.title : item.name
}
