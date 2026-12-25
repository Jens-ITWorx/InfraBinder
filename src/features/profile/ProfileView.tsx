import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  LockKeyhole,
  Plus,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../auth/useAuth'
import { useSignOutCheck } from '../../auth/useSignOutCheck'
import { HomelabSignOutDialog } from '../../components/dialogs/HomelabSignOutDialog'
import {
  changePassword,
  createApiKey,
  fetchSecurityEvents,
  logoutAll,
  revokeApiKey,
  rotateApiKey,
  updateProfile,
  type ApiKey,
  type SecurityEvent,
} from '../../auth/authClient'

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'IB'
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const cardClass = 'rounded-xl border border-slate-200 bg-white p-5'
const inputClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20'
const labelClass = 'mb-1.5 block text-[12px] font-medium uppercase tracking-[0.02em] text-slate-700'

export function ProfileView() {
  const { identity, profile, setProfile, signOut } = useAuth()
  const { pending, requestSignOut, cancelSignOut } = useSignOutCheck()

  const [name, setName] = useState(profile?.name ?? '')
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle ?? '')
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl ?? '')
  const [preferences, setPreferences] = useState(
    profile?.preferences ?? { compactView: false },
  )
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileStatus, setProfileStatus] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordStatus, setPasswordStatus] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null)
  const [changingPassword, setChangingPassword] = useState(false)
  const [lastPasswordChangeAt, setLastPasswordChangeAt] = useState(profile?.lastPasswordChangeAt ?? '')

  const [apiKeys, setApiKeys] = useState<ApiKey[]>(profile?.apiKeys ?? [])
  const [newKeyLabel, setNewKeyLabel] = useState('')
  const [newKeyScope, setNewKeyScope] = useState<'profile:read' | 'homelab:read'>('profile:read')
  const [newKeyExpiry, setNewKeyExpiry] = useState('')
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null)
  const [generatingKey, setGeneratingKey] = useState(false)
  const [keyError, setKeyError] = useState('')
  const [accountError, setAccountError] = useState('')
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([])

  useEffect(() => {
    let cancelled = false
    fetchSecurityEvents().then((result) => { if (!cancelled) setSecurityEvents(result.events) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])

  const isLocal = identity?.provider === 'local'
  const dirty = useMemo(() => {
    if (!profile) return false
    return (
      name !== profile.name ||
      jobTitle !== profile.jobTitle ||
      avatarUrl !== profile.avatarUrl ||
      preferences.compactView !== profile.preferences.compactView
    )
  }, [profile, name, jobTitle, avatarUrl, preferences])

  async function onSaveProfile() {
    setSavingProfile(true)
    setProfileStatus(null)
    try {
      const updated = await updateProfile({ name, jobTitle, avatarUrl, preferences })
      setProfile(updated)
      setProfileStatus('Preferences saved')
    } catch (error) {
      setProfileStatus(error instanceof Error ? error.message : 'Save failed')
    } finally {
      setSavingProfile(false)
    }
  }

  function onDiscard() {
    if (!profile) return
    setName(profile.name)
    setJobTitle(profile.jobTitle)
    setAvatarUrl(profile.avatarUrl)
    setPreferences(profile.preferences)
    setProfileStatus(null)
  }

  async function onChangePassword(event: FormEvent) {
    event.preventDefault()
    setChangingPassword(true)
    setPasswordStatus(null)
    try {
      const result = await changePassword(currentPassword, newPassword)
      setLastPasswordChangeAt(result.lastPasswordChangeAt)
      setPasswordStatus({ tone: 'ok', message: 'Password updated' })
      setCurrentPassword('')
      setNewPassword('')
    } catch (error) {
      setPasswordStatus({ tone: 'error', message: error instanceof Error ? error.message : 'Update failed' })
    } finally {
      setChangingPassword(false)
    }
  }

  async function onGenerateKey() {
    setKeyError('')
    setGeneratingKey(true)
    try {
      const result = await createApiKey(newKeyLabel.trim(), [newKeyScope], newKeyScope === 'homelab:read' ? ['ws-homelab'] : [], newKeyExpiry ? new Date(`${newKeyExpiry}T23:59:59Z`).toISOString() : null)
      setApiKeys(result.apiKeys)
      setRevealedSecret(result.secret)
      setNewKeyLabel('')
      if (profile) setProfile({ ...profile, apiKeys: result.apiKeys })
    } catch (error) {
      setKeyError(error instanceof Error ? error.message : 'Could not create the key.')
    } finally {
      setGeneratingKey(false)
    }
  }

  async function onRevokeKey(id: string) {
    const result = await revokeApiKey(id)
    setApiKeys(result.apiKeys)
    if (profile) setProfile({ ...profile, apiKeys: result.apiKeys })
  }

  async function runAccountAction(action: () => Promise<unknown>, showError: (message: string) => void) {
    showError('')
    try {
      await action()
    } catch (error) {
      showError(error instanceof Error ? error.message : 'The operation could not be completed. Please try again.')
    }
  }

  async function onRotateKey(id: string) {
    const result = await rotateApiKey(id)
    setApiKeys(result.apiKeys)
    setRevealedSecret(result.secret)
    if (profile) setProfile({ ...profile, apiKeys: result.apiKeys })
  }

  if (!identity || !profile) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Profile Settings</h1>
        <p className="mt-2 text-sm text-slate-700">Only signed-in accounts have profile settings.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-slate-500">Account</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Profile Settings</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void requestSignOut(() => void runAccountAction(async () => { await logoutAll(); await signOut() }, setAccountError))} className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Sign out all devices</button>
          <button type="button" onClick={() => void requestSignOut(() => void runAccountAction(signOut, setAccountError))} className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Sign out</button>
        </div>
      </header>
      {accountError && <p role="alert" className="mb-4 text-sm">{accountError}</p>}
      {pending && (
        <HomelabSignOutDialog edits={pending.edits} onCancel={cancelSignOut} onConfirm={() => { cancelSignOut(); pending.leave() }} />
      )}

      <div className="grid grid-cols-12 gap-4">
        {/* Personal Identity */}
        <section className={`col-span-12 lg:col-span-8 ${cardClass}`}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserRound size={18} className="text-indigo-500" />
              <h2 className="text-lg font-semibold text-slate-950">Personal Identity</h2>
            </div>
            <span className="rounded bg-slate-100 px-2 py-1 text-xs font-medium uppercase tracking-wide text-slate-500">Editable</span>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="pf-name">Full name</label>
                <input id="pf-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className={labelClass} htmlFor="pf-title">Job title</label>
                <input id="pf-title" className={inputClass} value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-2 border-indigo-500 bg-slate-900 text-xl font-semibold text-white">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  initialsOf(name)
                )}
              </div>
              <input
                className={`${inputClass} text-xs`}
                placeholder="Avatar image URL (optional)"
                aria-label="Avatar image URL (optional)"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClass} htmlFor="pf-email">Email address</label>
              <div className="flex items-center gap-2">
                <input id="pf-email" readOnly value={profile.email} className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-500`} />
                <Lock size={16} className="text-indigo-700" aria-hidden />
              </div>
              <p className="mt-1 text-xs italic text-slate-500">
                {isLocal ? 'Local administrator account.' : 'Managed by your identity provider (Entra ID).'}
              </p>
            </div>
          </div>
        </section>

        {/* Access & Environment */}
        <section className={`col-span-12 lg:col-span-4 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-2">
            <Server size={18} className="text-indigo-500" />
            <h2 className="text-lg font-semibold text-slate-950">Access &amp; Environment</h2>
          </div>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-700">Sign-in method</dt>
              <dd className="font-medium text-slate-950">
                {identity.provider === 'local' ? 'Local account' : identity.provider === 'entra' ? 'Entra ID' : 'Entra ID (demo)'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-700">MFA</dt>
              <dd className="flex items-center gap-1.5 font-medium text-slate-950">
                <span className={`h-2 w-2 rounded-full ${identity.mfa ? 'bg-emerald-800' : 'bg-amber-600'}`} />
                {identity.mfa && identity.provider === 'entra' ? 'Confirmed at sign-in' : isLocal ? 'Local password' : 'Unconfirmed'}
              </dd>
            </div>
            {identity.tenantId && (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate-700">Tenant</dt>
                <dd className="max-w-[55%] truncate font-mono text-[12px] text-slate-950" title={identity.tenantId}>{identity.tenantId}</dd>
              </div>
            )}
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-2">
                {identity.canAccessHomelab ? (
                  <BadgeCheck size={18} className="text-emerald-800" />
                ) : (
                  <ShieldCheck size={18} className="text-slate-500" />
                )}
                <p className="text-sm font-semibold text-slate-950">Homelab workspace</p>
              </div>
              <p className="mt-1 text-[12px] text-slate-700">
                {identity.canAccessHomelab
                  ? 'This account is entitled to the private Homelab data.'
                  : 'Restricted. This account only sees demo workspaces.'}
              </p>
            </div>
          </dl>
        </section>

        {/* Security */}
        <section className={`col-span-12 lg:col-span-6 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-2">
            <LockKeyhole size={18} className="text-indigo-500" />
            <h2 className="text-lg font-semibold text-slate-950">Security</h2>
          </div>
          <p className="mb-3 text-[13px] text-slate-700">
            Last password change: <span className="font-medium text-slate-950">{lastPasswordChangeAt ? formatDate(lastPasswordChangeAt) : '—'}</span>
          </p>
          {isLocal ? (
            <form onSubmit={onChangePassword} className="space-y-3">
              <div>
                <label className={labelClass} htmlFor="pf-cur">Current password</label>
                <input id="pf-cur" type="password" className={inputClass} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </div>
              <div>
                <label className={labelClass} htmlFor="pf-new">New password (min. 12 chars)</label>
                <input id="pf-new" type="password" className={inputClass} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={12} />
              </div>
              {passwordStatus && (
                <p className={`text-[13px] ${passwordStatus.tone === 'ok' ? 'text-emerald-800' : 'text-rose-800'}`}>{passwordStatus.message}</p>
              )}
              <button
                type="submit"
                disabled={changingPassword}
                className="flex items-center justify-center gap-2 rounded-md bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-600 disabled:opacity-60"
              >
                {changingPassword ? <Loader2 size={15} className="animate-spin" /> : <LockKeyhole size={15} />} Update password
              </button>
            </form>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[13px] text-slate-700">
              Credentials for this account are managed in Microsoft Entra ID.
            </div>
          )}
        </section>

        {/* Workspace Preferences */}
        <section className={`col-span-12 lg:col-span-6 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-2">
            <SlidersHorizontal size={18} className="text-indigo-500" />
            <h2 className="text-lg font-semibold text-slate-950">Workspace Preferences</h2>
          </div>
          <div className="space-y-3">
            <PreferenceToggle
              label="Compact view"
              description="Maximise information density across dashboards and tables."
              checked={preferences.compactView}
              onChange={(value) => setPreferences((prev) => ({ ...prev, compactView: value }))}
            />
            <p className="text-[12px] leading-5 text-slate-500">Display language follows the product language. Additional languages will only appear after complete translations are available.</p>
          </div>
        </section>

        <section className={`col-span-12 ${cardClass}`}>
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck size={18} className="text-indigo-500" />
            <h2 className="text-lg font-semibold text-slate-950">Security activity</h2>
          </div>
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {securityEvents.length === 0 && <p className="p-4 text-sm text-slate-500">No account security events recorded yet.</p>}
            {securityEvents.slice(0, 8).map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium capitalize text-slate-950">{event.eventType.replaceAll('.', ' ')}</span>
                  <span className="block text-xs text-slate-500">{securityEventSource(event)}</span>
                </span>
                <span className="font-mono text-xs text-slate-500">{formatDate(event.occurredAt)}</span>
              </div>
            ))}
          </div>
        </section>

        {/* API Keys */}
        <section className={`col-span-12 ${cardClass} p-0 overflow-hidden`}>
          <div className="flex flex-col gap-3 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <KeyRound size={18} className="text-indigo-500" />
              <h2 className="text-lg font-semibold text-slate-950">API Keys &amp; Integrations</h2>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <input
                className={`${inputClass} w-44`}
                placeholder="Key label"
                aria-label="Key label"
                maxLength={80}
                value={newKeyLabel}
                onChange={(e) => setNewKeyLabel(e.target.value)}
              />
              <label className="grid gap-1 text-xs">Scope
                <select className={inputClass} aria-label="API key scope" value={newKeyScope} onChange={(event) => setNewKeyScope(event.target.value as 'profile:read' | 'homelab:read')}>
                  <option value="profile:read">Profile read</option>
                  {identity.canAccessHomelab && <option value="homelab:read">Homelab read</option>}
                </select>
              </label>
              <label className="grid gap-1 text-xs">Expiry (optional)
                <input type="date" className={inputClass} aria-label="API key expiry" value={newKeyExpiry} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setNewKeyExpiry(event.target.value)} />
              </label>
              <button
                type="button"
                onClick={onGenerateKey}
                disabled={generatingKey || !newKeyLabel.trim()}
                className="flex items-center gap-1.5 rounded-md border border-indigo-500 px-3 py-2 text-sm font-medium text-indigo-500 hover:bg-slate-50 disabled:opacity-60"
              >
                {generatingKey ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Generate
              </button>
            </div>
          </div>

          {keyError && <p className="px-5 py-3 text-sm" role="alert">{keyError}</p>}
          {revealedSecret && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-[13px] text-emerald-900">
              <span>Copy your new key now — it won’t be shown again:</span>
              <code className="rounded bg-white px-2 py-1 font-mono text-[12px] text-slate-950">{revealedSecret}</code>
              <button
                type="button"
                onClick={() => { void navigator.clipboard?.writeText(revealedSecret) }}
                className="flex items-center gap-1 rounded border border-emerald-300 px-2 py-1 text-[12px] hover:bg-white"
              >
                <Copy size={13} /> Copy
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="p-3 font-medium">Label</th>
                  <th className="p-3 font-medium">Token hint</th>
                  <th className="p-3 font-medium">Access</th>
                  <th className="p-3 font-medium">Created / used</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {apiKeys.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-5 text-center text-[13px] text-slate-500">No API keys yet.</td>
                  </tr>
                )}
                {apiKeys.map((key) => (
                  <tr key={key.id} className="hover:bg-slate-50">
                    <td className="p-3 font-medium text-slate-950">{key.label}</td>
                    <td className="p-3 font-mono text-[12px] text-slate-700">{key.tokenHint}</td>
                    <td className="p-3 text-[12px] text-slate-700">{key.scopes.join(', ')}{key.expiresAt ? <div>Expires {formatDate(key.expiresAt)}</div> : null}</td>
                    <td className="p-3 text-slate-700">{formatDate(key.createdAt)}<div className="text-xs text-slate-500">{key.lastUsedAt ? `Used ${formatDate(key.lastUsedAt)}` : 'Never used'}</div></td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${key.status === 'active' ? 'bg-slate-50 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                        {key.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {key.status === 'active' ? (
                        <span className="flex justify-end gap-2">
                          {(!key.scopes.includes('homelab:read') || identity.canAccessHomelab) && <button type="button" onClick={() => void runAccountAction(() => onRotateKey(key.id), setKeyError)} className="text-[13px] font-medium text-indigo-500 hover:underline">Rotate</button>}
                          <button type="button" onClick={() => void runAccountAction(() => onRevokeKey(key.id), setKeyError)} className="text-[13px] font-medium text-rose-600 hover:underline">Revoke</button>
                        </span>
                      ) : (
                        <span className="text-[13px] text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Sticky footer actions for identity + preferences */}
      <footer className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        {profileStatus && <span className="mr-auto text-[13px] text-emerald-800">{profileStatus}</span>}
        <button
          type="button"
          onClick={onDiscard}
          disabled={!dirty || savingProfile}
          className="rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          Discard changes
        </button>
        <button
          type="button"
          onClick={onSaveProfile}
          disabled={!dirty || savingProfile}
          className="flex items-center gap-2 rounded-md bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 disabled:opacity-50"
        >
          {savingProfile ? <Loader2 size={15} className="animate-spin" /> : null} Save preferences
        </button>
      </footer>
    </div>
  )
}

function PreferenceToggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3">
      <div>
        <p className="text-sm font-semibold text-slate-950">{label}</p>
        <p className="text-[12px] text-slate-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-indigo-500' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-[2px] h-5 w-5 rounded-full bg-white transition-all ${checked ? 'left-[22px]' : 'left-[2px]'}`} />
      </button>
    </div>
  )
}

function securityEventSource(event: SecurityEvent) {
  const provider = typeof event.detail.provider === 'string' ? event.detail.provider : ''
  const namespace = typeof event.detail.namespace === 'string' ? event.detail.namespace : ''
  if (provider === 'entra') return 'Microsoft Entra ID'
  if (provider === 'local') return 'Local authentication'
  if (namespace) return `Automated security control · ${namespace}`
  if (event.eventType.startsWith('api_key.')) return 'API key management'
  if (event.eventType.startsWith('session.')) return 'Account session'
  return event.requestId ? 'Authenticated platform request' : 'Account security'
}
