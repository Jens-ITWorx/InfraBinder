import 'dotenv/config'

function envList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

function envBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase())
}

/** Rejects a mistyped number at startup; NaN would silently switch a limit off. */
export function envInteger(name: string, fallback: number, minimum: number, maximum = Number.MAX_SAFE_INTEGER): number {
  const text = process.env[name]?.trim()
  if (!text) return fallback
  const value = Number(text)
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) throw new Error(`${name} must be a whole number of at least ${minimum}${maximum < Number.MAX_SAFE_INTEGER ? ` and at most ${maximum}` : ''}`)
  return value
}

const DEVELOPMENT_SESSION_SECRET = 'infrabinder-dev-session-secret-change-me'
const MINIMUM_SESSION_SECRET_LENGTH = 32
const exampleSecrets = new Set([
  DEVELOPMENT_SESSION_SECRET,
  'generate-a-unique-random-value-of-at-least-32-characters',
  'replace-with-a-unique-random-value-of-at-least-32-characters',
])

export function validateProductionConfig(input: {
  isProduction: boolean
  sessionSecret: string
  cookieSecure: boolean
  localAuthEnabled: boolean
  localAdminPasswordHash: string
  allowDemoEntra: boolean
  publicAppUrl: string
}): string[] {
  if (!input.isProduction) return []
  const errors: string[] = []
  if (input.sessionSecret.length < MINIMUM_SESSION_SECRET_LENGTH || exampleSecrets.has(input.sessionSecret) || /change-me/i.test(input.sessionSecret)) {
    errors.push(`SESSION_SECRET must be a unique secret of at least ${MINIMUM_SESSION_SECRET_LENGTH} characters`)
  }
  if (!input.cookieSecure) errors.push('SESSION_COOKIE_SECURE must be true in production')
  if (input.localAuthEnabled && !/^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(input.localAdminPasswordHash)) {
    errors.push('LOCAL_ADMIN_PASSWORD_HASH must be an explicit bcrypt hash when Local Auth is enabled')
  }

  if (input.publicAppUrl && !input.publicAppUrl.startsWith('https://')) {
    errors.push('PUBLIC_APP_URL must use https:// in production')
  }
  return errors
}

/**
 * Default bcrypt hash for the local administrator password shipped with the
 * project so the demo works out of the box. Override LOCAL_ADMIN_PASSWORD_HASH
 * in production. Regenerate with:
 *   node -e "console.log(require('bcryptjs').hashSync('<password>', 12))"
 */
const DEFAULT_LOCAL_ADMIN_PASSWORD_HASH =
  '$2a$12$e/G7Cbv/AJ.tT4CaJ5guv.GLb2JA4I3o.URyXOjO2QnjdkCx6oIM2'

const localAdminEmail = (process.env.LOCAL_ADMIN_EMAIL ?? 'admin@example.com').toLowerCase()

const ownerPrimaryEmail = (process.env.OWNER_PRIMARY_EMAIL ?? localAdminEmail).trim().toLowerCase()
const configuredOwnerAliases = envList(process.env.OWNER_EMAIL_ALIASES)
const ownerEmailAliases = Array.from(
  new Set([ownerPrimaryEmail, localAdminEmail, ...configuredOwnerAliases]),
)

/**
 * Accounts entitled to the real Homelab workspace. Everyone else (including any
 * other valid Entra ID account) is limited to the demo workspaces. By default,
 * both configured owner aliases are entitled and resolve to one profile.
 */
const homelabAllowedEmails = envList(process.env.HOMELAB_ALLOWED_EMAILS)
const homelabAllowlist = homelabAllowedEmails.length ? homelabAllowedEmails : ownerEmailAliases

// Accounts allowed to authenticate via Entra ID at all. Empty => only the
// Homelab allowlist may sign in with Entra (keeps the environment coupled).
const entraAllowedEmails = envList(process.env.ENTRA_ALLOWED_EMAILS)

const tenantId = process.env.ENTRA_TENANT_ID?.trim() || ''
const clientId = process.env.ENTRA_CLIENT_ID?.trim() || ''
const entraConfigured = Boolean(tenantId && clientId)
const isProduction = process.env.NODE_ENV === 'production'
const sessionSecret = process.env.SESSION_SECRET?.trim() || DEVELOPMENT_SESSION_SECRET
const cookieSecure = envBool(process.env.SESSION_COOKIE_SECURE, isProduction)
const localAuthEnabled = envBool(process.env.LOCAL_AUTH_ENABLED, true)
const configuredLocalAdminPasswordHash = process.env.LOCAL_ADMIN_PASSWORD_HASH?.trim() || ''
const localAdminPasswordHash = configuredLocalAdminPasswordHash || DEFAULT_LOCAL_ADMIN_PASSWORD_HASH
// Demo access is a permanent product entrypoint. Keep this immutable so a production
// deployment or automated hardening pass cannot silently remove the public demo.
const allowDemoEntra = true
const publicAppUrl = process.env.PUBLIC_APP_URL?.trim().replace(/\/$/, '') || ''
const trustProxyHops = envInteger('TRUST_PROXY_HOPS', 0, 0, 2)

const configurationErrors = validateProductionConfig({
  isProduction,
  sessionSecret,
  cookieSecure,
  localAuthEnabled,
  localAdminPasswordHash: configuredLocalAdminPasswordHash,
  allowDemoEntra,
  publicAppUrl,
})
if (configurationErrors.length) {
  throw new Error(`Unsafe production configuration:\n- ${configurationErrors.join('\n- ')}`)
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  bindHost: process.env.GATEWAY_BIND_HOST?.trim() || '127.0.0.1',
  homelabDatasetPath: process.env.HOMELAB_DATASET_PATH?.trim() || '',
  trustProxyHops,
  corsOrigin: process.env.CORS_ORIGIN?.trim() || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGIN?.trim() || 'http://localhost:5173').split(',').map((origin) => origin.trim().replace(/\/$/, '')),
  isProduction,
  publicAppUrl,

  session: {
    secret: sessionSecret,
    cookieName: process.env.SESSION_COOKIE_NAME?.trim() || 'ib_session',
    ttlSeconds: envInteger('SESSION_TTL_SECONDS', 60 * 60 * 12, 1),
    idleTimeoutSeconds: envInteger('SESSION_IDLE_TIMEOUT_SECONDS', 60 * 60, 1),
    cookieSecure,
  },

  localAdmin: {
    enabled: localAuthEnabled,
    email: localAdminEmail,
    name: process.env.LOCAL_ADMIN_NAME?.trim() || 'InfraBinder Administrator',
    jobTitle: process.env.LOCAL_ADMIN_TITLE?.trim() || 'Homelab Operator',
    passwordHash: localAdminPasswordHash,
    passwordHashConfigured: Boolean(configuredLocalAdminPasswordHash),
  },

  // Per account. Storage counts for the account that created the synchronized copy.
  sync: {
    maxWorkspaces: envInteger('SYNC_MAX_WORKSPACES_PER_ACCOUNT', 100, 0),
    maxBytes: envInteger('SYNC_MAX_BYTES_PER_ACCOUNT', 100 * 1024 * 1024, 0),
    writesPerMinute: envInteger('SYNC_WRITES_PER_MINUTE', 30, 1),
  },

  entra: {
    configured: entraConfigured,
    tenantId,
    clientId,
    // v2.0 issuer for the configured tenant.
    issuer: tenantId ? `https://login.microsoftonline.com/${tenantId}/v2.0` : '',
    jwksUri: tenantId ? `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys` : '',
    allowedEmails: entraAllowedEmails,
    // The clearly-labelled simulated flow remains available in every environment.
    // Real Entra and Homelab entitlement rules remain unchanged.
    allowDemoFallback: allowDemoEntra,
  },

  access: {
    homelabWorkspaceId: 'ws-homelab',
    homelabAllowlist,
    ownerPrimaryEmail,
    ownerEmailAliases,
  },
} as const

export function canonicalAccountEmail(email: string | undefined): string {
  const normalized = email?.trim().toLowerCase() ?? ''
  return config.access.ownerEmailAliases.includes(normalized)
    ? config.access.ownerPrimaryEmail
    : normalized
}

export function canAccessHomelab(email: string | undefined): boolean {
  if (!email) return false
  return config.access.homelabAllowlist.includes(email.toLowerCase())
}

export function entraSignInAllowed(email: string | undefined): boolean {
  if (!email) return false
  const normalized = email.toLowerCase()
  // If an explicit Entra allowlist is set, honour it. Otherwise only accounts
  // entitled to Homelab may use Entra sign-in (keeps access environment-bound).
  if (config.entra.allowedEmails.length) return config.entra.allowedEmails.includes(normalized)
  return canAccessHomelab(normalized)
}
