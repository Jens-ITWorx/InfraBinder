import type { Procedure, ProcedureRun, ProcedureRunStep } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { AuditEventInput } from '../../lib/lifecycle'
import {
  buildProcedureRunMarkdown,
  cancelProcedureRun,
  completeProcedureRun,
  startProcedureRun,
  updateProcedureRunStep,
} from '../../lib/procedureRuns'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'

type ProcedureRunActionOptions = {
  state: LocalFirstData
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  setTransientStatus: (status: string, timeout?: number) => void
}

export function buildProcedureRunActions({ state, persistWithAudit, setTransientStatus }: ProcedureRunActionOptions) {
  const persistRun = (run: ProcedureRun, summary: string, status: string) => {
    const exists = state.procedureRuns.some((item) => item.id === run.id)
    const procedureRuns = exists
      ? state.procedureRuns.map((item) => item.id === run.id ? run : item)
      : [run, ...state.procedureRuns]
    persistWithAudit({ ...state, procedureRuns }, {
      workspaceId: run.workspaceId,
      entityType: 'ProcedureRun',
      entityId: run.id,
      action: 'procedure_run',
      summary,
    }, status)
  }

  const onStartRun = (procedure: Procedure) => {
    const run = startProcedureRun(state, procedure.id)
    persistRun(run, `Procedure run started for ${procedure.title}`, 'Procedure run started locally')
    return run
  }

  const onUpdateStep = (run: ProcedureRun, stepId: string, patch: Partial<Pick<ProcedureRunStep, 'status' | 'notes'>>) => {
    try {
      const updated = updateProcedureRunStep(run, stepId, patch)
      persistRun(updated, `Procedure run step updated for ${run.procedureTitle}`, 'Procedure run updated locally')
    } catch (error) {
      setTransientStatus(error instanceof Error ? error.message : 'Procedure run update failed', 2400)
    }
  }

  const onCompleteRun = (run: ProcedureRun, verificationNotes: string, confirmedOpenSteps = false) => {
    try {
      const completed = completeProcedureRun(run, verificationNotes, undefined, confirmedOpenSteps)
      persistRun(completed, `Procedure run completed for ${run.procedureTitle}`, 'Procedure run completed locally')
      return true
    } catch (error) {
      setTransientStatus(error instanceof Error ? error.message : 'Procedure run completion failed', 2400)
      return false
    }
  }

  const onCancelRun = (run: ProcedureRun, runNotes: string) => {
    try {
      const cancelled = cancelProcedureRun(run, runNotes)
      persistRun(cancelled, `Procedure run cancelled for ${run.procedureTitle}`, 'Procedure run cancelled locally')
      return true
    } catch (error) {
      setTransientStatus(error instanceof Error ? error.message : 'Procedure run cancellation failed', 2400)
      return false
    }
  }

  const onExportRun = (run: ProcedureRun) => {
    const markdown = buildProcedureRunMarkdown(state, run)
    downloadTextFile(`${safeFilename(`${run.procedureTitle}-run-report`)}.md`, markdown, 'text/markdown;charset=utf-8')
    persistWithAudit(state, {
      workspaceId: run.workspaceId,
      entityType: 'ProcedureRun',
      entityId: run.id,
      action: 'export',
      summary: `Procedure run report exported for ${run.procedureTitle}`,
    }, 'Procedure run report downloaded')
  }

  return {
    onStartRun,
    onUpdateStep,
    onCompleteRun,
    onCancelRun,
    onExportRun,
  }
}
