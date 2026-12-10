import { Router } from 'express'
import { config } from '../config.ts'
import { requireHomelabOrApiKey } from '../middleware.ts'
import { buildHomelabDataset, HomelabDatasetUnavailableError } from '../data/homelabDataset.ts'

export const homelabRouter = Router()

/**
 * Returns the real Homelab dataset. Guarded by `requireHomelab`, so any account
 * that is not on the Homelab allowlist receives 403 and the data never leaves
 * the server. This is the enforced boundary that keeps Homelab private.
 */
homelabRouter.get('/data', requireHomelabOrApiKey, (_req, res) => {
  try {
    res.json({
      workspaceId: config.access.homelabWorkspaceId,
      dataset: buildHomelabDataset(),
    })
  } catch (error) {
    if (error instanceof HomelabDatasetUnavailableError) {
      res.status(503).json({ error: 'The protected Homelab dataset is not available', code: 'HOMELAB_DATA_UNAVAILABLE' })
      return
    }
    throw error
  }
})
