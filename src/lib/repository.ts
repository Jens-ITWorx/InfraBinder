export type { EntityCollection, LocalFirstData } from '../types/dataContracts'
export { createRepository } from './repositoryStore'
export { createDemoSeedData } from './demoSeed'
export { deriveAssetMissingFields, normalizeInfraData } from './repositoryNormalization'
// Note: the full seed including the private Homelab workspace lives in
// './repositorySeed' and is intentionally NOT re-exported here, so it never
// enters the client bundle. Import it directly in tests/tooling only.
