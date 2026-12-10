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
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    ...init,
  })
  const text = await response.text()
  const body = text ? JSON.parse(text) : {}
  if (!response.ok) {
    throw new AuthError(body?.error ?? `Request failed (${response.status})`, response.status)
  }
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

export function fetchSyncedWorkspaces(): Promise<{ workspaces: Array<Omit<SyncedWorkspace, 'encryptedPayload'>> }> {
  return request('/sync/workspaces')
}

export function fetchSyncedWorkspace(workspaceId: string): Promise<{ workspace: SyncedWorkspace }> {
  return request(`/sync/workspaces/${encodeURIComponent(workspaceId)}`)
}

export function saveSyncedWorkspace(workspaceId: string, input: { name: string; encryptedPayload: string; checksum: string; baseVersion: number }): Promise<{ workspace: SyncedWorkspace }> {
  return request(`/sync/workspaces/${encodeURIComponent(workspaceId)}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function fetchWorkspaceSyncEvents(workspaceId: string): Promise<{ events: Array<{ id: string; version: number; actorEmail: string; action: string; occurredAt: string; detail: Record<string, unknown> }> }> {
  return request(`/sync/workspaces/${encodeURIComponent(workspaceId)}/events`)
}

export function fetchOrganizationMembers(organizationId: string): Promise<{ members: Array<{ email: string; role: SyncedWorkspace['role']; createdAt: string; updatedAt: string }> }> {
  return request(`/sync/organizations/${encodeURIComponent(organizationId)}/members`)
}

export function setOrganizationMemberRole(organizationId: string, email: string, role: SyncedWorkspace['role']): Promise<{ status: 'updated' }> {
  return request(`/sync/organizations/${encodeURIComponent(organizationId)}/members/${encodeURIComponent(email)}`, { method: 'PUT', body: JSON.stringify({ role }) })
}
