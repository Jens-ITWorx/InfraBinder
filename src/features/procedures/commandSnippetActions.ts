import type { CommandSnippet } from '../../types'
import type { ConfirmDialogState } from '../../components/dialogs/AppDialogs'
import type { AuditEventInput } from '../../lib/lifecycle'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildCommandSnippetMarkdown, normalizeCommandSnippet, validateCommandSnippetDraft } from '../../lib/commandSnippets'
import { downloadTextFile, safeFilename } from '../../lib/browserFiles'
import { newRecordId } from '../../lib/recordIds'

type CommandSnippetActionOptions = {
  state: LocalFirstData
  persistWithAudit: (next: LocalFirstData, event: AuditEventInput, status?: string) => void
  requestConfirm: (config: ConfirmDialogState) => void
  setTransientStatus: (status: string, timeout?: number) => void
}

export function buildCommandSnippetActions({ state, persistWithAudit, requestConfirm, setTransientStatus }: CommandSnippetActionOptions) {
  const save = (draft: Partial<CommandSnippet>, workspaceId: string) => {
    const validation = validateCommandSnippetDraft(draft, state, workspaceId)
    if (Object.keys(validation.errors).length) {
      setTransientStatus(Object.values(validation.errors)[0] ?? 'Command snippet validation failed', 2600)
      return { ok: false as const, validation }
    }
    const now = new Date().toISOString()
    const existing = state.commandSnippets.find((item) => item.id === draft.id)
    const snippet = normalizeCommandSnippet({
      ...existing,
      ...validation.value,
      id: draft.id ?? newRecordId('cmd', workspaceId),
      workspaceId,
      title: validation.value.title?.trim() ?? '',
      command: validation.value.command?.trim() ?? '',
      description: validation.value.description?.trim() ?? '',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    } as CommandSnippet, now)
    const commandSnippets = existing
      ? state.commandSnippets.map((item) => item.id === snippet.id ? snippet : item)
      : [snippet, ...state.commandSnippets]
    persistWithAudit({ ...state, commandSnippets }, {
      workspaceId,
      entityType: 'CommandSnippet',
      entityId: snippet.id,
      action: existing ? 'update' : 'create',
      summary: `Command snippet ${snippet.title} ${existing ? 'updated' : 'created'}`,
    }, existing ? 'Command snippet updated locally' : 'Command snippet created locally')
    return { ok: true as const, snippet, validation }
  }

  const archive = (snippet: CommandSnippet) => {
    requestConfirm({
      title: 'Archive command snippet?',
      message: `${snippet.title} will be hidden from active procedure views, search and command library lists. It can still be restored from Archived Items.`,
      confirmLabel: 'Archive snippet',
      cancelLabel: 'Cancel',
      destructive: true,
      cancelStatus: 'Command snippet archive cancelled',
      onConfirm: () => {
        const now = new Date().toISOString()
        persistWithAudit({
          ...state,
          commandSnippets: state.commandSnippets.map((item) => item.id === snippet.id ? { ...item, archivedAt: now, updatedAt: now } : item),
        }, {
          workspaceId: snippet.workspaceId,
          entityType: 'CommandSnippet',
          entityId: snippet.id,
          action: 'archive',
          summary: `Command snippet ${snippet.title} archived`,
        }, 'Command snippet archived locally')
      },
    })
  }

  const copyCommand = (snippet: CommandSnippet) => {
    setTransientStatus('Copy command requested. Review before pasting into any shell.', 2200)
    if (!navigator.clipboard?.writeText) {
      setTransientStatus('Clipboard unavailable in this browser; use Download Markdown instead.', 2600)
      return
    }
    void navigator.clipboard.writeText(snippet.command).then(() => {
      setTransientStatus('Command copied. Review before pasting into any shell.', 2200)
    }).catch(() => setTransientStatus('Copy failed; use Download Markdown instead.', 2600))
  }

  const exportMarkdown = (snippet: CommandSnippet) => {
    const markdown = buildCommandSnippetMarkdown(state, snippet)
    downloadTextFile(`${safeFilename(`${snippet.title}-command-snippet`)}.md`, markdown, 'text/markdown;charset=utf-8')
    persistWithAudit(state, {
      workspaceId: snippet.workspaceId,
      entityType: 'CommandSnippet',
      entityId: snippet.id,
      action: 'export',
      summary: `Command snippet ${snippet.title} exported`,
    }, 'Command snippet Markdown downloaded')
  }

  return {
    onSaveCommandSnippet: save,
    onArchiveCommandSnippet: archive,
    onCopyCommand: copyCommand,
    onExportCommandSnippet: exportMarkdown,
  }
}
