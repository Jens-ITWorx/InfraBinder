import { useState, type ReactNode } from 'react'
import { CloudDownload, CloudUpload, RefreshCcw, ShieldCheck, Trash2 } from 'lucide-react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime } from '../../lib/browserFiles'
import { SettingsSection } from './SettingsPrimitives'
import { WorkspaceSyncMembers } from './WorkspaceSyncMembers'
import { useWorkspaceSync, type WorkspaceSync } from './useWorkspaceSync'

const minimumPassphrase = 12

type WorkspaceSyncProps = {
  workspace: Workspace
  data: LocalFirstData
  onApply: (data: LocalFirstData, workspaceId: string) => Promise<void>
}

export function WorkspaceSyncPanel(props: WorkspaceSyncProps) {
  const { identity } = useAuth()
  const title = 'Encrypted workspace synchronization'
  if (!identity) return <SettingsSection title={title} description="Sign in to keep an encrypted copy of a workspace on the gateway."><p className="text-sm text-slate-700">The demo stays in this browser.</p></SettingsSection>
  return (
    <SettingsSection title={title} description="Keep an end-to-end encrypted workspace copy on the authenticated gateway. The passphrase never leaves this browser and is never stored.">
      <WorkspaceSyncControls key={props.workspace.id} {...props} email={identity.email} />
    </SettingsSection>
  )
}

function WorkspaceSyncControls({ email, ...props }: WorkspaceSyncProps & { email: string }) {
  const { state, actions } = useWorkspaceSync({ ...props, email })
  const [passphrase, setPassphrase] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { remote, busy, pendingPull, needsPull } = state
  const ready = passphrase.length >= minimumPassphrase && !busy && !pendingPull

  return (
    <>
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <SyncFact label="Remote version" value={remote ? `v${remote.version}` : 'Not created'} />
        <SyncFact label="Your role" value={remote ? remote.role.replaceAll('_', ' ') : 'Not synchronized'} />
        <SyncFact label="Last synchronized" value={remote ? formatDateTime(remote.updatedAt) : 'Never'} />
      </div>
      {state.copies.length > 1 && (
        <label className="mt-4 block">
          <span className="mb-1.5 block text-xs font-semibold text-slate-600">Server copy</span>
          <select className="input" value={remote?.organizationId} onChange={(event) => actions.chooseCopy(event.target.value)}>
            {state.copies.map((copy) => <option key={copy.organizationId} value={copy.organizationId}>{copy.own ? 'Your own copy' : `Shared by ${copy.updatedBy}`} (v{copy.version})</option>)}
          </select>
        </label>
      )}
      <label className="mt-4 block">
        <span className="mb-1.5 block text-xs font-semibold text-slate-600">Workspace encryption passphrase</span>
        <input className="input" type="password" autoComplete="off" minLength={minimumPassphrase} value={passphrase} onChange={(event) => setPassphrase(event.target.value)} aria-describedby="sync-passphrase-help" />
        <span id="sync-passphrase-help" className="mt-1 block text-xs text-slate-600">At least {minimumPassphrase} characters. Keep it in your password manager: nobody can recover it.</span>
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="ib-primary-button px-3 py-2 text-sm" disabled={!ready || needsPull || !state.mayUpload} onClick={() => void actions.push(passphrase)}><CloudUpload size={16} /> Sync encrypted copy</button>
        <button type="button" className="ib-secondary-button px-3 py-2 text-sm" disabled={!ready || !remote} onClick={() => remote && void actions.preparePull(remote, passphrase)}><CloudDownload size={16} /> Pull and verify</button>
        <button type="button" className="ib-secondary-button px-3 py-2 text-sm" disabled={busy} onClick={() => void actions.refresh()}><RefreshCcw size={16} /> Refresh status</button>
      </div>
      <div role="status" aria-live="polite" className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[13px] leading-5 text-slate-800">{state.status}</div>
      {needsPull && !pendingPull && <p className="mt-2 text-sm text-slate-700">The gateway has a version that this browser has not seen. Pull it before you upload; changes you made here are kept.</p>}
      {!state.mayUpload && <p className="mt-2 text-sm text-slate-700">Your role can pull this workspace but not upload changes.</p>}
      {pendingPull && <PullPreview pending={pendingPull} busy={busy} onApply={() => void actions.applyPull()} onCancel={actions.cancelPull} />}

      {state.elsewhere.length > 0 && (
        <SyncSection title="On the gateway, not in this browser" text="Enter the passphrase of the workspace above, then open it here.">
          <ul className="mt-3 space-y-2">
            {state.elsewhere.map((entry) => (
              <li key={`${entry.organizationId}-${entry.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <span className="min-w-0"><strong className="block truncate">{entry.name}</strong><span className="text-xs text-slate-600">v{entry.version}, {formatDateTime(entry.updatedAt)}, by {entry.updatedBy}</span></span>
                <button type="button" className="ib-secondary-button px-3 py-2 text-sm" disabled={!ready} onClick={() => void actions.preparePull(entry, passphrase)}>Open here</button>
              </li>
            ))}
          </ul>
        </SyncSection>
      )}
      {remote && <WorkspaceSyncMembers email={email} role={remote.role} members={state.members} busy={busy} onSave={actions.saveMember} onRemove={actions.removeMember} />}
      {state.events.length > 0 && (
        <SyncSection title="Recent synchronization activity">
          <ol className="mt-3 space-y-2">{state.events.map((event) => <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-slate-50 px-3 py-2 text-[13px]"><span><strong>Version {event.version}</strong> by {event.actorEmail}</span><time className="text-slate-600" dateTime={event.occurredAt}>{formatDateTime(event.occurredAt)}</time></li>)}</ol>
        </SyncSection>
      )}
      {remote?.role === 'owner' && (
        <SyncSection title="Server copy" text={state.quota ? `Your account uses ${state.quota.workspaces} of ${state.quota.maxWorkspaces} workspaces and ${megabytes(state.quota.bytes)} of ${megabytes(state.quota.maxBytes)} MB on this gateway.` : undefined}>
          {confirmDelete ? (
            <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
              <p>Delete the server copy of {remote.name} for everyone who has access? This cannot be undone. The workspace in this browser stays.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="ib-secondary-button px-3 py-2 text-sm text-rose-700" disabled={busy} onClick={() => { setConfirmDelete(false); void actions.deleteCopy() }}>Delete server copy</button>
                <button type="button" className="ib-secondary-button px-3 py-2 text-sm" onClick={() => setConfirmDelete(false)}>Keep it</button>
              </div>
            </div>
          ) : <button type="button" className="ib-secondary-button mt-3 px-3 py-2 text-sm text-rose-700" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Delete server copy…</button>}
        </SyncSection>
      )}
    </>
  )
}

function PullPreview({ pending, busy, onApply, onCancel }: { pending: NonNullable<WorkspaceSync['state']['pendingPull']>; busy: boolean; onApply: () => void; onCancel: () => void }) {
  const { added, changed, removed, keptLocal } = pending.summary
  return (
    <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" data-testid="sync-pull-preview">
      <div className="flex items-start gap-2">
        <ShieldCheck size={17} className="mt-0.5 shrink-0" />
        <div>
          <strong>{pending.entry.name}, version {pending.version}</strong>
          <p className="mt-1 leading-5">In this browser {added} records are added, {changed} change and {removed} are removed. {keptLocal > 0 ? `${keptLocal} records with your own changes are kept; upload them afterwards.` : ''} Other workspaces stay as they are, and a rollback copy is made first.</p>
          {!pending.base.data && pending.summary.changed > 0 && <p className="mt-1 leading-5">This browser has no earlier synchronization to compare with, so the remote version wins wherever both sides differ.</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="ib-primary-button px-3 py-2 text-sm" disabled={busy} onClick={onApply}>Apply verified version</button>
        <button type="button" className="ib-secondary-button px-3 py-2 text-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}

function SyncSection({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return <div className="mt-5 border-t border-slate-200 pt-4"><h3 className="font-semibold text-slate-950">{title}</h3>{text && <p className="mt-1 text-[13px] leading-5 text-slate-600">{text}</p>}{children}</div>
}

function SyncFact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="text-xs font-semibold text-slate-600">{label}</div><div className="mt-1 truncate font-semibold text-slate-900 first-letter:uppercase" title={value}>{value}</div></div>
}

function megabytes(bytes: number) {
  return (bytes / 1_048_576).toFixed(bytes < 10_485_760 ? 1 : 0)
}
