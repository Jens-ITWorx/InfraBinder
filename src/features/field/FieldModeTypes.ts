import type { Asset, Procedure } from '../../types'

export type FieldTarget =
  | { type: 'asset'; item: Asset }
  | { type: 'procedure'; item: Procedure }
