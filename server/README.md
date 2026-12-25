# InfraBinder Auth &amp; Homelab Gateway

A small Node/Express service that provides authentication for InfraBinder and
enforces access to the **real Homelab workspace**. The demo workspaces stay
fully client-side (local-first); this service exists to gate the private Homelab
data and to manage identities, profiles and API keys.

## What it does

- **Local login** — verifies email + password against a bcrypt hash.
- **Entra ID login** — when configured, validates Microsoft Entra ID tokens
  server-side (tenant JWKS, issuer, audience, `tid`) and binds the account to the
  stable `tid` + `oid` at the first sign-in. Without that configuration a
  clearly-labelled **demo** Entra flow takes its place.
- **Session** — issues a signed JWT in an httpOnly cookie.
- **Homelab data** — `GET /api/homelab/data` returns the real Homelab dataset,
  to allowlisted Entra identities and their scoped API keys. The dataset
  is never part of the client bundle.
- **Profile & API keys** — profile fields, workspace preferences, local password
  change, and API key generation/revocation.
- **Encrypted workspace sync** — stores ciphertext per organization, with roles,
  version checks, checksum verification and per-account limits.

## Quick start

```bash
cd server
npm ci
npm run dev               # starts on http://localhost:4000
```

The SPA dev server proxies `/api` to this service (see `vite.config.ts`).

## Configuration

All options are documented in [`.env.example`](.env.example). The important ones:

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | Signs session cookies. **Required in production.** |
| `PUBLIC_APP_URL` | Canonical HTTPS app address used to recover Entra sign-in from an insecure HTTP URL. |
| `LOCAL_ADMIN_EMAIL` / `LOCAL_ADMIN_PASSWORD_HASH` | Built-in local account. Production requires an explicit bcrypt hash when local login is enabled. A new hash replaces a password that was changed in the interface. |
| `ENTRA_TENANT_ID` / `ENTRA_CLIENT_ID` | Enable real Entra ID validation, which replaces the simulated flow. |
| `ENTRA_ALLOWED_EMAILS` | Optional allowlist for who may sign in with Entra. |
| `HOMELAB_ALLOWED_EMAILS` | Accounts entitled to the protected Homelab workspace. |
| `HOMELAB_DATASET_PATH` | Absolute path to a private JSON dataset outside the repository; mount it read-only in containers. |
| `GATEWAY_BIND_HOST` | Gateway bind address; defaults to loopback. |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops, `0` to `2`; defaults to `0`. |
| `STATE_DIR` | Where profiles, API keys and synchronized workspaces are persisted. |
| `SYNC_MAX_WORKSPACES_PER_ACCOUNT` / `SYNC_MAX_BYTES_PER_ACCOUNT` / `SYNC_WRITES_PER_MINUTE` | Limits for encrypted workspace sync. |

## Endpoints

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness; returns only `{"status":"ok"}`. |
| `GET` | `/api/ready` | Storage and schema readiness. |
| `GET` | `/api/auth/config` | Public: tells the SPA whether Entra is configured. |
| `POST` | `/api/auth/login` | Local email + password. |
| `POST` | `/api/auth/entra` | Entra ID (`idToken`), or demo (`email`) when Entra is not configured. |
| `GET` | `/api/auth/session` | Current identity + profile. |
| `POST` | `/api/auth/logout` | Clears the session. |
| `POST` | `/api/auth/logout-all` | Revokes every session of the account. |
| `GET` | `/api/homelab/data` | Homelab dataset. **Requires Homelab entitlement.** |
| `GET`/`PATCH` | `/api/profile` | Read/update profile & preferences. |
| `POST` | `/api/profile/password` | Change the local password. |
| `GET` | `/api/profile/security-events` | Recent security events of the account. |
| `POST`/`DELETE` | `/api/profile/api-keys[/:id]` | Generate / revoke API keys. |
| `POST` | `/api/profile/api-keys/:id/rotate` | Replace an API key. |
| `GET` | `/api/sync/workspaces` | Synchronized copies and quota. |
| `GET`/`PUT`/`DELETE` | `/api/sync/workspaces/:id` | Read, upload or delete one copy. |
| `GET` | `/api/sync/workspaces/:id/events` | Synchronization history. |
| `GET` | `/api/sync/organizations/:id/members` | Members of a shared copy. |
| `PUT`/`DELETE` | `/api/sync/organizations/:id/members/:email` | Change or remove a member. |

Request bodies, status codes and limits are described in the
[API reference](../docs/reference/API.md).

## Regenerating the local password hash

In this directory:

```bash
node -e "console.log(require('bcryptjs').hashSync('<password>', 12))"
```

[`.env.example`](.env.example) contains a command for hosts that only have Docker.
Set the result as `LOCAL_ADMIN_PASSWORD_HASH`, in single quotes, and restart the
gateway. A changed hash discards a password set in the interface and signs out
every session of that account.

## Storage commands

`node --import tsx src/cli.ts` offers `health`, `backup`, `verify`, `restore` and
`entra-unbind`. Set `STATE_DIR` to the gateway state directory. The
[backup and restore runbook](../docs/operations/BACKUP_RESTORE_RUNBOOK.md) has the
Docker and non-Docker commands.

## Note on scope

Access control is enforced here on the server, which is the meaningful boundary
for the Homelab data. Client-side, the SPA simply never receives Homelab data
unless this service authorises it.
