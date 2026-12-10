import bcrypt from 'bcryptjs'
import { canonicalAccountEmail, config } from '../config.ts'
import { getPasswordHash } from '../data/store.ts'

export type LocalCredentials = { email: string; password: string }

function activeHash(email: string): string {
  return getPasswordHash(canonicalAccountEmail(email)) ?? config.localAdmin.passwordHash
}

/**
 * Verifies the local administrator credentials against the active bcrypt hash
 * (a per-account override if the password was changed, otherwise the configured
 * default). Homelab entitlement is evaluated separately for Entra identities.
 */
export async function verifyLocalCredentials({ email, password }: LocalCredentials): Promise<boolean> {
  if (!config.localAdmin.enabled) return false
  if (!email || !password) return false
  const matchesPassword = await bcrypt.compare(password, activeHash(config.localAdmin.email))
  return email.trim().toLowerCase() === config.localAdmin.email && matchesPassword
}
