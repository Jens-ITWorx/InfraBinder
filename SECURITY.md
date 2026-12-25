# InfraBinder security policy

Applies to InfraBinder 2.16.0 and later. Last reviewed: 2026-12-24. Owner: platform security.

InfraBinder is a hybrid local-first platform. Operational workspace documentation remains in the browser profile; the gateway provides Local Auth, Microsoft Entra ID validation, account profiles, revocable sessions, hashed API keys, security events and access-controlled Homelab data. It is not a password manager.

## Supported deployment boundary

- Put the application behind a trusted HTTPS reverse proxy.
- By default only a proxy on the same Docker host may report a visitor's address, and only the address that proxy saw itself. Name the proxy in `TRUSTED_PROXY_RANGES` when it runs on another machine.
- The application sends HSTS for its own host only. Set `includeSubDomains` at the proxy when every host under the domain uses HTTPS.
- Production startup requires a unique `SESSION_SECRET`, secure cookies and an explicit bcrypt password hash when Local Auth is enabled.
- Keep the public `Explore the demo` entrypoint available. It is client-side and limited to fictitious demo workspaces; it never grants Homelab entitlement.
- Restrict `CORS_ORIGIN` to the exact application origins.
- Persist `/data`, include it in backups and restrict filesystem access to the container/operator account.
- Do not expose the gateway port separately; Nginx proxies same-origin `/api` requests.
- Run as fixed UID/GID 10001 with a read-only root filesystem, `cap_drop: ALL`, no-new-privileges and only `/tmp` plus `/data` writable.

Release images should be scanned for OS/application vulnerabilities and secrets, with the resulting evidence retained outside Git by the deployment operator.

## Authentication and sessions

Protected Homelab reads require an allowlisted, verified Entra identity or a workspace-scoped API key granted by that identity. The gateway checks the owner's current allowlist membership on each key read. Schema 5 requires an entitled Entra session to rotate Homelab keys created under earlier schemas.

Real Entra tokens are verified against the configured tenant JWKS, issuer, audience and tenant claim. Simulated Entra identities are explicitly denied Homelab entitlement even if their supplied email matches the real allowlist. Local Auth uses bcrypt. Authentication endpoints are rate limited without disclosing whether an account exists; credential limits apply per address, per account and address, and more slowly per account; addresses that signed in before are exempt from the last one. The address is that of the connection, or the one reported by a proxy in `TRUSTED_PROXY_RANGES`. A successful sign-in clears the first two limits, and the limits of one endpoint never affect another. Counters live in memory with a fixed maximum, so a restart clears them. Session cookies are HttpOnly, SameSite=Lax and Secure in production. Sessions contain a unique ID and account session version; logout, logout-all and local password changes invalidate the relevant sessions.

Authenticated `/api` responses are never stored by the service worker and carry `Cache-Control: no-store`. Startup removes legacy shell caches before the first authentication probe so an older worker cannot replay a cached session during upgrade. Offline support is limited to the static application shell and browser-local workspace data.

State-changing cookie requests require a trusted Origin or Referer in production. API keys use Bearer authentication, are stored only as SHA-256 hashes of high-entropy secrets, and are restricted by scope and workspace. Revoked and expired keys are rejected immediately. The full key is shown once.

## No-secrets policy

Never enter passwords, tokens, private keys, recovery codes, full license keys or privileged configuration in workspace documentation. Record the approved secret-manager location instead. Exports, Markdown, ZIP files and screenshots may contain customer documentation and must be handled accordingly.

## Data and recovery

Browser workspaces and gateway account data are separate backup domains:

- Export browser workspace/all-data JSON for operational documentation.
- Back up, verify and restore `/data/infrabinder.sqlite` with the commands in the [backup and restore runbook](docs/operations/BACKUP_RESTORE_RUNBOOK.md). Restore only while the gateway is stopped.

The gateway refuses to silently replace corrupt legacy JSON and validates database integrity during backup and restore.
The Unraid deployment flow creates and verifies a timestamped predeploy SQLite backup, retains a creation-time checksum and protected copy outside the candidate's writable volume, and quiesces state-changing API calls during validation. If the new container fails creation, health or HTTP validation, or the deployment is interrupted, it restores that protected backup and recreates the previous release from its retained image. A copy of the runtime configuration, session secret included, stays in the protected release directory only as long as a rollback can need it.

## Security logging

Structured request logs contain request ID, method, path, status and duration. Security events contain event type and limited metadata. The gateway keeps them for 90 days, 10,000 at most; failed sign-ins and refused requests have their own limit, so nobody can push out the events of an account from outside. Passwords, tokens, cookies, full API keys and attachment content must never be logged. Compose and the Unraid template limit the container log to five files of 10 MiB.

## Reporting a vulnerability

Do not open a public issue for a vulnerability. Report it privately to the maintainers, using the repository's private security advisory feature where available or by direct contact with the repository owner. Include version, commit, reproduction steps and sanitized logs. Never include real credentials or customer data. High-impact reports should result in session/key rotation and a reviewed patch before public disclosure.
