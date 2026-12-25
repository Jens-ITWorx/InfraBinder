import { useState } from 'react'
import type { SyncRole } from './useWorkspaceSync'

const roles: Array<[SyncRole, string]> = [
  ['owner', 'Owner'],
  ['administrator', 'Administrator'],
  ['editor', 'Editor'],
  ['reviewer', 'Reviewer'],
  ['field_technician', 'Field technician'],
  ['viewer', 'Read-only auditor'],
]

export function WorkspaceSyncMembers({ email, role, members, busy, onSave, onRemove }: {
  email: string
  role: SyncRole
  members: Array<{ email: string; role: SyncRole }>
  busy: boolean
  onSave: (email: string, role: SyncRole) => Promise<void>
  onRemove: (email: string) => Promise<void>
}) {
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState<SyncRole>('viewer')
  const [removing, setRemoving] = useState('')
  const manages = role === 'owner' || role === 'administrator'
  const available = roles.filter(([value]) => value !== 'owner' || role === 'owner')

  return (
    <div className="mt-5 border-t border-slate-200 pt-4">
      <h3 className="font-semibold text-slate-950">Workspace access</h3>
      <p className="mt-1 text-[13px] leading-5 text-slate-600">Owners, administrators and editors can upload changes; the other roles can only pull. Share the passphrase with a colleague yourself, outside InfraBinder.</p>
      <ul className="mt-3 space-y-2">
        {members.map((member) => {
          const self = member.email.toLowerCase() === email.toLowerCase()
          return (
            <li key={member.email} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-medium">{member.email}{self && ' (you)'}</span>
              <span className="flex items-center gap-3">
                <span className="text-slate-600">{roles.find(([value]) => value === member.role)?.[1] ?? member.role}</span>
                {(manages || self) && (removing === member.email
                  ? <button type="button" className="ib-secondary-button px-2 py-1 text-xs text-rose-700" disabled={busy} onClick={() => { setRemoving(''); void onRemove(member.email) }}>{self ? 'Yes, leave' : 'Yes, remove'}</button>
                  : <button type="button" className="ib-secondary-button px-2 py-1 text-xs" disabled={busy} onClick={() => setRemoving(member.email)} aria-label={self ? 'Leave this workspace' : `Remove ${member.email}`}>{self ? 'Leave' : 'Remove'}</button>)}
              </span>
            </li>
          )
        })}
      </ul>
      {manages && (
        <form className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto]" onSubmit={(event) => { event.preventDefault(); void onSave(memberEmail.trim(), memberRole).then(() => setMemberEmail('')) }}>
          <input className="input" type="email" required value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="colleague@example.com" aria-label="Member email" />
          <select className="input" value={memberRole} onChange={(event) => setMemberRole(event.target.value as SyncRole)} aria-label="Member role">
            {available.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="ib-secondary-button px-3 py-2 text-sm" disabled={busy || !memberEmail.trim()}>Add or update</button>
        </form>
      )}
    </div>
  )
}
