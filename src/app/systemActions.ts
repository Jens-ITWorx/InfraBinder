import { appendAuditEvent } from '../lib/lifecycle'
import { updateReviewDefault, type ReviewDefaultKey } from '../lib/settings'
import { buildSystemImportActions } from './systemImportActions'
import type { SystemActionOptions } from './systemActionTypes'

export function buildSystemActions({
  state,
  repository,
  appSettings,
  setState,
  setSaveStatus,
  setActiveWorkspaceId,
  setView,
  setMobileMenuOpen,
  setQuickCaptureOpen,
  setEditor,
  setCaptureConversion,
  setSampleRestoreState,
  setSampleRestoreError,
  requestConfirm,
  patchSettings,
  persistSettings,
  persistState,
}: SystemActionOptions) {
  const importActions = buildSystemImportActions({
    state,
    appSettings,
    setSaveStatus,
    setActiveWorkspaceId,
    setView,
    requestConfirm,
    persistSettings,
    persistState,
  })

  const requestSampleRestore = () => {
    setSampleRestoreError('')
    setSampleRestoreState('confirm')
    setMobileMenuOpen(false)
  }

  const cancelSampleRestore = () => {
    setSampleRestoreState('cancelled')
    setSaveStatus('Sample restore cancelled')
    window.setTimeout(() => {
      setSampleRestoreState('idle')
      setSaveStatus('')
    }, 4000)
  }

  const confirmSampleRestore = async () => {
    setSampleRestoreState('restoring')
    setSampleRestoreError('')
    setSaveStatus('Restoring sample data...')
    setQuickCaptureOpen(false)
    setEditor(null)
    setCaptureConversion(null)
    setMobileMenuOpen(false)
    try {
      const seed = await repository.restoreSampleData()
      const next = {
        ...seed,
        auditEvents: appendAuditEvent(seed.auditEvents ?? [], {
          workspaceId: 'ws-acme',
          entityType: 'Workspace',
          entityId: 'ws-acme',
          action: 'reset',
          summary: 'Sample data restored to stable fictitious seed',
        }),
      }
      setState(next)
      await repository.saveAllData(next)
      patchSettings({ lastSavedAt: new Date().toISOString() })
      setActiveWorkspaceId('ws-acme')
      setView('workspaces')
      setSaveStatus('Sample data restored.')
      setSampleRestoreState('success')
      window.setTimeout(() => {
        setSampleRestoreState('idle')
        setSaveStatus('')
      }, 2200)
    } catch (error) {
      setSampleRestoreError(error instanceof Error ? error.message : 'Sample restore failed')
      setSaveStatus('Sample restore failed')
      setSampleRestoreState('error')
    }
  }

  const saveReviewDefault = (key: ReviewDefaultKey, days: number) => {
    persistSettings(updateReviewDefault(appSettings, key, days))
    setSaveStatus('Review defaults saved locally')
    window.setTimeout(() => setSaveStatus(''), 1800)
  }

  const saveBackupReminderDays = (days: number) => {
    persistSettings({
      ...appSettings,
      backupReminderDays: Math.max(1, Math.round(days)),
    })
    setSaveStatus('Backup reminder saved locally')
    window.setTimeout(() => setSaveStatus(''), 1800)
  }

  const markQaEvidenceGenerated = () => {
    persistSettings({
      ...appSettings,
      lastQaEvidenceAt: new Date().toISOString(),
    })
    setSaveStatus('QA evidence report generated')
    window.setTimeout(() => setSaveStatus(''), 1800)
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
