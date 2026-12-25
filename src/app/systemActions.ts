import { createPreImportSnapshot } from '../lib/importSnapshots'
import { appendAuditEvent } from '../lib/lifecycle'
import { createDemoSeedData } from '../lib/repository'
import { forgetSyncBases } from '../lib/syncBase'
import { updateReviewDefault, type ReviewDefaultKey } from '../lib/settings'
import { buildSystemImportActions } from './systemImportActions'
import type { SystemActionOptions } from './systemActionTypes'

export function buildSystemActions({
  state,
  appSettings,
  setTransientStatus,
  setActiveWorkspaceId,
  setView,
  setMobileMenuOpen,
  setQuickCaptureOpen,
  setEditor,
  setCaptureConversion,
  setSampleRestoreState,
  setSampleRestoreError,
  requestConfirm,
  persistSettings,
  persistImportSnapshots,
  persistState,
}: SystemActionOptions) {
  const importActions = buildSystemImportActions({
    state,
    appSettings,
    setTransientStatus,
    setActiveWorkspaceId,
    setView,
    requestConfirm,
    persistImportSnapshots,
    persistState,
  })

  const requestSampleRestore = () => {
    setSampleRestoreError('')
    setSampleRestoreState('confirm')
    setMobileMenuOpen(false)
  }

  const cancelSampleRestore = () => {
    setSampleRestoreState('cancelled')
    setTransientStatus('Sample restore cancelled', 4000)
    window.setTimeout(() => setSampleRestoreState('idle'), 4000)
  }

  const confirmSampleRestore = async () => {
    setSampleRestoreState('restoring')
    setSampleRestoreError('')
    setTransientStatus('Restoring sample data...', 'stay')
    setQuickCaptureOpen(false)
    setEditor(null)
    setCaptureConversion(null)
    setMobileMenuOpen(false)
    try {
      const seed = createDemoSeedData()
      const workspaceId = seed.workspaces[0].id
      await persistImportSnapshots((stored) => createPreImportSnapshot(stored, state, 'sample-restore'))
      await forgetSyncBases([...state.workspaces, ...seed.workspaces].map((workspace) => workspace.id))
      const saved = await persistState({
        ...seed,
        auditEvents: appendAuditEvent(seed.auditEvents, {
          workspaceId,
          entityType: 'Workspace',
          entityId: workspaceId,
          action: 'reset',
          summary: 'Sample data restored to stable fictitious seed',
        }),
      }, 'Sample data restored.')
      if (!saved) throw new Error('The browser refused to store the sample data.')
      setActiveWorkspaceId(workspaceId)
      setView('workspaces')
      setTransientStatus('Sample data restored.', 2200)
      setSampleRestoreState('success')
      window.setTimeout(() => setSampleRestoreState('idle'), 2200)
    } catch (error) {
      setSampleRestoreError(error instanceof Error ? error.message : 'Sample restore failed')
      setTransientStatus('Sample restore failed', 'stay')
      setSampleRestoreState('error')
    }
  }

  const saveReviewDefault = (key: ReviewDefaultKey, days: number) => {
    persistSettings(updateReviewDefault(appSettings, key, days))
    setTransientStatus('Review defaults saved locally')
  }

  const saveBackupReminderDays = (days: number) => {
    persistSettings({
      ...appSettings,
      backupReminderDays: Math.max(1, Math.round(days)),
    })
    setTransientStatus('Backup reminder saved locally')
  }

  const markQaEvidenceGenerated = () => {
    persistSettings({
      ...appSettings,
      lastQaEvidenceAt: new Date().toISOString(),
    })
    setTransientStatus('QA evidence report generated')
  }

  return {
    requestSampleRestore,
    cancelSampleRestore,
    confirmSampleRestore,
    ...importActions,
    saveReviewDefault,
    saveBackupReminderDays,
    markQaEvidenceGenerated,
  }
}
