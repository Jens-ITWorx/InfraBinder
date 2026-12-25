import type { LocalFirstData } from '../types/dataContracts'

export type AuthProvider = 'local' | 'entra' | 'entra-demo'

export type AuthIdentity = {
  email: string
  name: string
  jobTitle: string
  provider: AuthProvider
  mfa: boolean
  canAccessHomelab: boolean
  tenantId?: string
}

export type AuthServerConfig = {
  entraConfigured: boolean
  allowDemoEntra: boolean
  clientId: string
  tenantId: string
  localAuthEnabled: boolean
  publicAppUrl: string
}

export type ApiKey = {
  id: string
  label: string
  tokenHint: string
  createdAt: string
  status: 'active' | 'revoked'
  expiresAt: string | null
  lastUsedAt: string | null
  scopes: Array<'profile:read' | 'homelab:read'>
  workspaceIds: string[]
}

export type UserProfile = {
  email: string
  name: string
  jobTitle: string
  avatarUrl: string
  preferences: {
    compactView: boolean
  }
  apiKeys: ApiKey[]
  lastPasswordChangeAt: string
}

export type AuthResult = { identity: AuthIdentity; profile: UserProfile }
export type SecurityEvent = { id: string; occurredAt: string; eventType: string; requestId: string | null; detail: Record<string, unknown> }
export type SyncedWorkspace = { id: string; organizationId: string; name: string; version: number; encryptedPayload: string; checksum: string; updatedAt: string; updatedBy: string; role: 'owner' | 'administrator' | 'editor' | 'reviewer' | 'field_technician' | 'viewer' }

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api'

export class AuthError extends Error {
  status: number
  /** Machine-readable reason, such as VERSION_CONFLICT. */
  code?: string
  retryAfter?: number
  constructor(message: string, status: number, body: { code?: unknown; retryAfter?: unknown } = {}) {
    super(message)
    this.status = status
    if (typeof body.code === 'string') this.code = body.code
    if (typeof body.retryAfter === 'number') this.retryAfter = body.retryAfter
  }
}

function parseBody(text: string): Record<string, unknown> & { error?: string; code?: unknown; retryAfter?: unknown } | null {
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    ...init,
  })
  const body = parseBody(await response.text())
  if (!response.ok) {
    throw new AuthError(body?.error ?? `Request failed (${response.status})`, response.status, body ?? {})
  }
  // A proxy can answer 200 with its own page; that is not the gateway.
  if (!body) throw new AuthError('The gateway sent an unreadable answer', 502)
  return body as T
}

export function isAuthApiReachable(): Promise<boolean> {
  return request('/health')
    .then(() => true)
    .catch(() => false)
}

export function fetchAuthConfig(): Promise<AuthServerConfig> {
  return request<AuthServerConfig>('/auth/config', { signal: AbortSignal.timeout(6_000) })
}

export function fetchSession(): Promise<(AuthResult & { authenticated: true }) | { authenticated: false }> {
  return request('/auth/session', { signal: AbortSignal.timeout(6_000) })
}

export function loginLocal(email: string, password: string): Promise<AuthResult> {
  return request<AuthResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function loginEntraWithToken(idToken: string): Promise<AuthResult> {
  return request<AuthResult>('/auth/entra', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  })
}

export function loginEntraDemo(email: string, name?: string): Promise<AuthResult> {
  return request<AuthResult>('/auth/entra', {
    method: 'POST',
    body: JSON.stringify({ email, name }),
  })
}

export function logout(): Promise<{ ok: boolean }> {
  return request('/auth/logout', { method: 'POST' })
}

export function fetchHomelabDataset(): Promise<{ workspaceId: string; dataset: Partial<LocalFirstData> }> {
  return request('/homelab/data')
}

export function fetchProfile(): Promise<UserProfile> {
  return request<UserProfile>('/profile')
}

export function updateProfile(patch: Partial<Omit<UserProfile, 'apiKeys' | 'email'>>): Promise<UserProfile> {
  return request<UserProfile>('/profile', { method: 'PATCH', body: JSON.stringify(patch) })
}

export function changePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; lastPasswordChangeAt: string }> {
  return request('/profile/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

export function createApiKey(label: string, scopes: ApiKey['scopes'], workspaceIds: string[], expiresAt: string | null): Promise<{ key: ApiKey; secret: string; apiKeys: ApiKey[] }> {
  return request('/profile/api-keys', { method: 'POST', body: JSON.stringify({ label, scopes, workspaceIds, expiresAt }) })
}

export function fetchSecurityEvents(): Promise<{ events: SecurityEvent[]; limit: number; offset: number }> {
  return request('/profile/security-events?limit=25&offset=0')
}

export function logoutAll(): Promise<{ ok: boolean }> {
  return request('/auth/logout-all', { method: 'POST' })
}

export function revokeApiKey(id: string): Promise<{ apiKeys: ApiKey[] }> {
  return request(`/profile/api-keys/${id}`, { method: 'DELETE' })
}

export function rotateApiKey(id: string): Promise<{ key: ApiKey; secret: string; apiKeys: ApiKey[] }> {
  return request(`/profile/api-keys/${id}/rotate`, { method: 'POST' })
}

export type SyncedWorkspaceEntry = Omit<SyncedWorkspace, 'encryptedPayload'> & { own: boolean }
export type SyncQuota = { workspaces: number; bytes: number; maxWorkspaces: number; maxBytes: number }

/** Copies of one workspace id can exist in several organizations, so every call names one; `own` creates a copy of your own. */
function syncPath(workspaceId: string, organizationId: string, suffix = '') {
  return `/sync/workspaces/${encodeURIComponent(workspaceId)}${suffix}?organizationId=${encodeURIComponent(organizationId)}`
}

function memberPath(organizationId: string, email: string) {
  return `/sync/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(email)}`
}

export function fetchSyncedWorkspaces(): Promise<{ workspaces: SyncedWorkspaceEntry[]; quota: SyncQuota }> {
  return request('/sync/workspaces')
}

export function fetchSyncedWorkspace(workspaceId: string, organizationId: string): Promise<{ workspace: SyncedWorkspace }> {
  return request(syncPath(workspaceId, organizationId))
}

export function saveSyncedWorkspace(workspaceId: string, organizationId: string, input: { name: string; encryptedPayload: string; checksum: string; baseVersion: number }): Promise<{ workspace: SyncedWorkspace }> {
  return request(syncPath(workspaceId, organizationId), { method: 'PUT', body: JSON.stringify(input) })
}

export function deleteSyncedWorkspace(workspaceId: string, organizationId: string): Promise<{ status: 'deleted' }> {
  return request(syncPath(workspaceId, organizationId), { method: 'DELETE' })
}

export function fetchWorkspaceSyncEvents(workspaceId: string, organizationId: string): Promise<{ events: Array<{ id: string; version: number; actorEmail: string; action: string; occurredAt: string; detail: Record<string, unknown> }> }> {
  return request(syncPath(workspaceId, organizationId, '/events'))
}

export function fetchOrganizationMembers(organizationId: string): Promise<{ members: Array<{ email: string; role: SyncedWorkspace['role']; createdAt: string; updatedAt: string }> }> {
  return request(`/sync/organizations/${encodeURIComponent(organizationId)}/members`)
}

export function setOrganizationMemberRole(organizationId: string, email: string, role: SyncedWorkspace['role']): Promise<{ status: 'updated' }> {
  return request(memberPath(organizationId, email), { method: 'PUT', body: JSON.stringify({ role }) })
}

export function removeOrganizationMember(organizationId: string, email: string): Promise<{ status: 'removed' }> {
  return request(memberPath(organizationId, email), { method: 'DELETE' })
}
