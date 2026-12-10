import { useCallback, useEffect, useState } from 'react'
import { CloudDownload, CloudUpload, RefreshCcw, ShieldCheck } from 'lucide-react'
import type { Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import type { BackupPayload, ImportPlan, ImportReport } from '../../lib/importExport'
import { AuthError, fetchOrganizationMembers, fetchSyncedWorkspaces, fetchWorkspaceSyncEvents, setOrganizationMemberRole, type SyncedWorkspace } from '../../auth/authClient'
import { useAuth } from '../../auth/useAuth'
import { pullEncryptedWorkspace, pushEncryptedWorkspace } from '../../lib/workspaceSync'
import { formatDateTime } from '../../lib/browserFiles'
import { SettingsSection } from './SettingsPrimitives'

type WorkspaceSyncProps = {
  workspace: Workspace
  data: LocalFirstData
  onImport: (payload: unknown, plan: ImportPlan) => ImportReport
}

export function WorkspaceSyncPanel(props: WorkspaceSyncProps) {
  const { identity } = useAuth()
  const versionKey = identity
    ? `infrabinder:sync-base:${encodeURIComponent(identity.email)}:${encodeURIComponent(props.workspace.id)}`
    : undefined
  return <WorkspaceSyncControls key={versionKey ?? props.workspace.id} {...props} versionKey={versionKey} />
}

function WorkspaceSyncControls({ workspace, data, onImport, versionKey }: WorkspaceSyncProps & { versionKey?: string }) {
  const [passphrase, setPassphrase] = useState('')
  const [baseVersion, setBaseVersion] = useState(() => readBaseVersion(versionKey))
  const [remoteVersion, setRemoteVersion] = useState(0)
  const [remoteUpdatedAt, setRemoteUpdatedAt] = useState('')
  const [role, setRole] = useState('not synchronized')
  const [organizationId, setOrganizationId] = useState('')
  const [members, setMembers] = useState<Array<{ email: string; role: SyncedWorkspace['role'] }>>([])
  const [events, setEvents] = useState<Array<{ id: string; version: number; actorEmail: string; occurredAt: string }>>([])
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState<SyncedWorkspace['role']>('viewer')
  const [status, setStatus] = useState('Checking encrypted workspace storage…')
  const [busy, setBusy] = useState(false)
  const [pendingPull, setPendingPull] = useState<{ payload: BackupPayload; version: number } | null>(null)
  const needsPull = remoteVersion > 0 && remoteVersion !== baseVersion

  const rememberBaseVersion = (version: number) => {
    setBaseVersion(version)
    if (!versionKey) return
    try {
      localStorage.setItem(versionKey, String(version))
    } catch {
      // The accepted version still applies until the panel is closed.
    }
  }

  const refreshRemote = useCallback(async () => {
    setBusy(true)
    try {
      const { workspaces } = await fetchSyncedWorkspaces()
      const remote = workspaces.find((item) => item.id === workspace.id)
      setRemoteVersion(remote?.version ?? 0)
      setRemoteUpdatedAt(remote?.updatedAt ?? '')
      setRole(remote?.role ?? 'not synchronized')
      setOrganizationId(remote?.organizationId ?? '')
      setStatus(remote ? 'Encrypted server copy available.' : 'No encrypted server copy exists yet.')
      if (remote?.organizationId) {
        const [memberResult, eventResult] = await Promise.all([fetchOrganizationMembers(remote.organizationId), fetchWorkspaceSyncEvents(workspace.id)])
        setMembers(memberResult.members)
        setEvents(eventResult.events.slice(0, 5))
      } else {
        setMembers([]); setEvents([])
      }
    } catch {
      setStatus('Central storage is unavailable. Local work remains available.')
    } finally { setBusy(false) }
  }, [workspace.id])

  useEffect(() => { void refreshRemote() }, [refreshRemote])

  const refreshMembers = async (organization = organizationId) => {
    if (!organization) return
    const result = await fetchOrganizationMembers(organization)
    setMembers(result.members)
  }

  const push = async () => {
    if (needsPull || pendingPull) return
    setBusy(true)
    try {
      const { workspace: saved } = await pushEncryptedWorkspace({ workspace, data, passphrase, baseVersion: remoteVersion ? baseVersion : 0 })
      rememberBaseVersion(saved.version)
      setRemoteVersion(saved.version); setRemoteUpdatedAt(saved.updatedAt); setRole(saved.role)
      setOrganizationId(saved.organizationId); await refreshMembers(saved.organizationId)
      const eventResult = await fetchWorkspaceSyncEvents(workspace.id)
      setEvents(eventResult.events.slice(0, 5))
      setStatus(`Encrypted workspace synchronized as version ${saved.version}.`)
    } catch (error) {
      setStatus(error instanceof AuthError && error.status === 409 ? 'Sync conflict detected. Pull and review the remote version before uploading again.' : error instanceof Error ? error.message : 'Workspace synchronization failed.')
    } finally { setBusy(false) }
  }

  const preparePull = async () => {
    setBusy(true)
    try {
      const result = await pullEncryptedWorkspace(workspace.id, passphrase)
      setRemoteVersion(result.workspace.version)
      setPendingPull({ payload: result.payload, version: result.workspace.version })
      setStatus(`Remote version ${result.workspace.version} decrypted and verified. Review before applying.`)
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Remote workspace could not be prepared.') }
    finally { setBusy(false) }
  }

  const applyPull = () => {
    if (!pendingPull) return
    const report = onImport(pendingPull.payload, { mode: 'single-workspace', workspaceId: workspace.id })
    rememberBaseVersion(pendingPull.version)
    setPendingPull(null)
    setStatus(`Remote workspace applied: ${report.updatedCount} updated, ${report.createdCount} created.`)
  }

  const saveMember = async () => {
    if (!organizationId || !memberEmail.trim()) return
    setBusy(true)
    try {
      await setOrganizationMemberRole(organizationId, memberEmail.trim(), memberRole)
      await refreshMembers(organizationId)
      setMemberEmail('')
      setStatus(`Membership updated for ${memberEmail.trim()}.`)
    } catch (error) { setStatus(error instanceof Error ? error.message : 'Membership could not be updated.') }
    finally { setBusy(false) }
  }

  return (
    <SettingsSection title="Encrypted workspace synchronization" description="Keep an end-to-end encrypted workspace copy on the authenticated gateway. The passphrase never leaves this browser and is never stored.">
      <div className="grid gap-2 text-sm sm:grid-cols-3">
        <SyncFact label="Remote version" value={remoteVersion ? `v${remoteVersion}` : 'Not created'} />
        <SyncFact label="Your role" value={role.replaceAll('_', ' ')} />
        <SyncFact label="Last synchronized" value={remoteUpdatedAt ? formatDateTime(remoteUpdatedAt) : 'Never'} />
      </div>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Workspace encryption passphrase</span>
        <input className="input" type="password" autoComplete="off" minLength={12} value={passphrase} onChange={(event) => setPassphrase(event.target.value)} placeholder="At least 12 characters — store it in your password manager" />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || needsPull || Boolean(pendingPull) || passphrase.length < 12} onClick={push}><CloudUpload size={16} /> Sync encrypted copy</button>
        <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-50" disabled={busy || !remoteVersion || passphrase.length < 12} onClick={preparePull}><CloudDownload size={16} /> Pull and verify</button>
        <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold disabled:opacity-50" disabled={busy} onClick={() => void refreshRemote()}><RefreshCcw size={16} /> Refresh status</button>
      </div>
      <div role="status" aria-live="polite" className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-[13px] leading-5 text-indigo-900">{status}</div>
      {needsPull && !pendingPull && <p className="mt-2 text-sm text-slate-700">Pull and apply the remote version before uploading from this browser.</p>}
      {pendingPull && <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"><div className="flex items-start gap-2"><ShieldCheck size={17} className="mt-0.5" /><div><strong>Verified remote version {pendingPull.version}</strong><p className="mt-1 leading-5">Applying replaces matching workspace records through the guarded import workflow. Other workspaces remain untouched.</p></div></div><div className="mt-3 flex gap-2"><button className="rounded-lg bg-amber-900 px-3 py-2 text-sm font-semibold text-white" onClick={applyPull}>Apply verified version</button><button className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold" onClick={() => setPendingPull(null)}>Cancel</button></div></div>}
      {organizationId && <div className="mt-5 border-t border-slate-200 pt-4"><h3 className="font-semibold text-slate-950">Workspace access</h3><p className="mt-1 text-[13px] leading-5 text-slate-600">Roles are enforced by the gateway. Reviewers and field technicians can pull; only owners, administrators and editors can synchronize changes.</p><div className="mt-3 space-y-2">{members.map((member) => <div key={member.email} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"><span className="min-w-0 truncate font-medium">{member.email}</span><span className="shrink-0 capitalize text-slate-600">{member.role.replaceAll('_', ' ')}</span></div>)}</div>{['owner', 'administrator'].includes(role) && <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]"><input className="input" type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="colleague@example.com" aria-label="Member email" /><select className="input" value={memberRole} onChange={(event) => setMemberRole(event.target.value as SyncedWorkspace['role'])} aria-label="Member role"><option value="administrator">Administrator</option><option value="editor">Editor</option><option value="reviewer">Reviewer</option><option value="field_technician">Field technician</option><option value="viewer">Read-only auditor</option></select><button className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50" disabled={busy || !memberEmail.trim()} onClick={saveMember}>Add or update</button></div>}</div>}
      {events.length > 0 && <div className="mt-5 border-t border-slate-200 pt-4"><h3 className="font-semibold text-slate-950">Recent synchronization activity</h3><ol className="mt-3 space-y-2">{events.map((event) => <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-lg bg-slate-50 px-3 py-2 text-[13px]"><span><strong>Version {event.version}</strong> by {event.actorEmail}</span><time className="text-slate-600" dateTime={event.occurredAt}>{formatDateTime(event.occurredAt)}</time></li>)}</ol></div>}
    </SettingsSection>
  )
}

function readBaseVersion(versionKey: string | undefined): number {
  if (!versionKey) return 0
  try {
    const version = Number(localStorage.getItem(versionKey))
    return Number.isSafeInteger(version) && version > 0 ? version : 0
  } catch {
    return 0
  }
}

function SyncFact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="mt-1 truncate font-semibold capitalize text-slate-900" title={value}>{value}</div></div>
}
