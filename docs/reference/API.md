# InfraBinder gateway API

Applies to InfraBinder 2.15 and later. Last reviewed: 2026-08-30.

The gateway API is intentionally small. Browser-local workspace data is not exposed as a server API. API keys currently support read-only profile or protected Homelab access according to their scopes and workspace restrictions.

## Authentication

Create a key under Profile → API Keys & Integrations. Copy the secret immediately; only its hash is stored. Send it as a Bearer token:

```bash
curl -H "Authorization: Bearer ib_live_..." \
  https://infrabinder.example.com/api/homelab/data
```

Required permission for this endpoint:

- scope `homelab:read`;
- workspace `ws-homelab`;
- the key must be issued or rotated in an entitled Entra session and its owner must remain on the Homelab allowlist.

When upgrading to SQLite schema 5, sign in with Entra and rotate any existing Homelab keys. Older keys lack a recorded Entra grant. Update the secret in each integration after rotation. Profile-only keys continue to work.

Expired, revoked, rotated, incorrectly scoped or incorrectly bound keys return 401 or 403. Rotation invalidates the previous secret immediately. Avoid placing keys in URLs, scripts committed to Git, screenshots or logs.

## Operational endpoints

- `GET /api/health`: process liveness, release version and commit.
- `GET /api/ready`: storage connectivity and schema readiness.

These endpoints do not return secrets or account data. State-changing browser calls are cookie authenticated and require a trusted request origin; Bearer calls do not use cookies.

All `/api` responses carry `Cache-Control: no-store` and are excluded from the PWA cache. Express limits JSON request bodies to 2 MiB; Nginx permits up to 3 MiB so Express can return the documented JSON error instead of a proxy-generated HTML response. Encrypted workspace payloads are limited to 1,750,000 characters inside that envelope. Larger JSON request bodies return `413 PAYLOAD_TOO_LARGE`.
