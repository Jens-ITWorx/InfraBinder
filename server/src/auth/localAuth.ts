import { createHash } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { canonicalAccountEmail, config } from '../config.ts'
import { adoptEnvironmentPassword, getPasswordHash, recordSecurityEvent } from '../data/store.ts'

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

/**
 * Runs at startup. A password set in the interface overrides the configured
 * hash, but only until the operator configures a different hash: that is how a
 * lost password is recovered. Removing the variable never resets anything,
 * because the development default must not replace a chosen password.
 */
export function applyEnvironmentPassword(): void {
  if (!config.localAdmin.enabled) return
  const email = canonicalAccountEmail(config.localAdmin.email)
  const fingerprint = createHash('sha256').update(config.localAdmin.passwordHash).digest('hex')
  if (adoptEnvironmentPassword({ email, fingerprint, mayReplace: config.localAdmin.passwordHashConfigured })) {
    recordSecurityEvent('password.environment_reset', email, { sessionsRevoked: true })
  }
}
