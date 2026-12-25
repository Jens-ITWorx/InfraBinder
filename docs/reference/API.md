# InfraBinder gateway API

Applies to InfraBinder 2.16 and later. Last reviewed: 2026-12-24.

The gateway API is intentionally small. Browser-local workspace data is not exposed as a server API. API keys currently support read-only profile or protected Homelab access according to their scopes and workspace restrictions. Every other endpoint needs a signed-in browser session.

## Conventions

- Bodies are JSON. Errors have the form `{ "error": "<text for people>", "code": "<STABLE_CODE>" }`; some also carry `requestId` or a detail field named below. A few older sign-in and profile errors have no `code`.
- Every response has an `X-Request-Id` header. The same id is in the gateway log.
- All `/api` responses carry `Cache-Control: no-store` and are excluded from the PWA cache.
- State-changing browser calls are cookie authenticated and require a trusted request origin. Bearer calls do not use cookies.

These errors can occur on every endpoint:

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_JSON` | The request body is not valid JSON. |
| 400 | `BAD_REQUEST` | The request could not be read, for example because of invalid URL encoding. |
| 401 | none | Not signed in. |
| 403 | `ORIGIN_REJECTED` | The request came from an origin that is not in `CORS_ORIGIN`. |
| 404 | `NOT_FOUND` | Unknown endpoint, or a record this account cannot open. |
| 413 | `PAYLOAD_TOO_LARGE` | The body exceeds the limit. |
| 429 | `RATE_LIMITED` | Too many requests. `Retry-After` and `retryAfter` give the seconds to wait. |
| 500 | `INTERNAL_ERROR` | The gateway failed. Details are only in the log, under the `requestId`. |
| 503 | `DEPLOYMENT_READ_ONLY` | A release is being verified. |

Express limits JSON request bodies to 2 MiB; Nginx permits up to 3 MiB so Express can return the documented JSON error instead of a proxy-generated HTML response.

## Operational endpoints

- `GET /api/health`: process liveness. Returns exactly `{"status":"ok"}`.
- `GET /api/ready`: storage connectivity and schema readiness, with the storage driver and schema version.
- `GET /api/auth/config`: which sign-in methods the browser can offer.

These endpoints are public and return no secrets, account data, release version or commit. Operators find the version and commit in the `gateway.started` log line and in the OCI labels of the image.

## Sign-in

- `POST /api/auth/login` with `{ email, password }`: local administrator.
- `POST /api/auth/entra` with `{ idToken }`: Microsoft Entra ID. Only when Entra is not configured, the simulated flow accepts `{ email, name? }` instead.
- `GET /api/auth/session`, `POST /api/auth/logout`, `POST /api/auth/logout-all`.

Local sign-in has three limits: per address, per combination of address and account, and a slower one per account across all addresses. The last one does not apply to an address that signed in to that account before, so an attack from elsewhere cannot lock out the owner. After `Retry-After` one new attempt is evaluated. Unknown accounts get the same answers as existing ones.

| Status | Code | Entra sign-in |
| --- | --- | --- |
| 401 | `INVALID_TOKEN` | The token could not be validated. |
| 403 | `ACCOUNT_NOT_ALLOWED` | The account has no access to this environment. |
| 403 | `ENTRA_IDENTITY_MISMATCH` | The address is linked to a different Microsoft account. See [the runbook](../operations/BACKUP_RESTORE_RUNBOOK.md#entra-account-was-recreated). |

The simulated flow never proves who somebody is. It refuses every address the same way and allows five refusals per 15 minutes per visitor address, but an address that works does get a session. Configure Entra when the list of allowed addresses is confidential.

## API keys

Create a key under Profile → API Keys & Integrations. Copy the secret immediately; only its hash is stored. Send it as a Bearer token:

```bash
curl -H "Authorization: Bearer ib_live_..." \
  https://infrabinder.example.com/api/homelab/data
```

Required permission for this endpoint:

- scope `homelab:read`;
- workspace `ws-homelab`;
- the key must be issued or rotated in an entitled Entra session and its owner must remain on the Homelab allowlist.

When the protected dataset is missing or invalid, `GET /api/homelab/data` returns `503 HOMELAB_DATA_UNAVAILABLE`.

`GET /api/profile` accepts a key with scope `profile:read` and then returns only the email address, name, job title and avatar.

Homelab keys created before SQLite schema 5 lack a recorded Entra grant. Sign in with Entra and rotate them, then update the secret in each integration. Profile-only keys continue to work.

Expired, revoked, rotated, incorrectly scoped or incorrectly bound keys return 401 or 403. Rotation invalidates the previous secret immediately. Avoid placing keys in URLs, scripts committed to Git, screenshots or logs.

## Encrypted workspace synchronization

The gateway stores ciphertext made in the browser. Each synchronized copy belongs to an organization with members. Roles `owner`, `administrator` and `editor` can upload; `reviewer`, `field_technician` and `viewer` can only read.

### Workspace ids and copies

A workspace id is unique within one organization, so two accounts can both have a `ws-acme`. An account can therefore have access to more than one copy with the same id: its own and copies shared by others. Without a selection the gateway uses the copy the account created itself, otherwise the one it has had access to longest. A new invitation never changes that choice.

All `/api/sync/workspaces/:id` calls accept `?organizationId=`:

- an organization id from the list selects that copy;
- `own` selects the copy this account created. A `PUT` with `own` and `baseVersion` 0 creates it, also when somebody shares a copy with the same id.

Clients should pass the `organizationId` they got from the list and remember the accepted version per organization, because version numbers of different copies are unrelated.

### Endpoints

`GET /api/sync/workspaces` returns `200`:

```json
{
  "workspaces": [{ "id": "ws-acme", "organizationId": "…", "name": "ACME", "version": 3, "checksum": "…", "updatedAt": "…", "updatedBy": "…", "role": "owner", "own": true }],
  "quota": { "workspaces": 1, "bytes": 48211, "maxWorkspaces": 100, "maxBytes": 104857600 }
}
```

`GET /api/sync/workspaces/:id` returns `200` with `{ workspace }`, including `encryptedPayload`.

`PUT /api/sync/workspaces/:id` with `{ name, encryptedPayload, checksum, baseVersion }` returns `201` for a new copy and `200` for an update, both with `{ workspace }`. `checksum` is the hexadecimal SHA-256 of the UTF-8 bytes of `encryptedPayload`. `baseVersion` is the version last accepted by this browser, or 0 for a new copy. A copy that is created again after deletion continues its version numbers, so an old browser gets a conflict instead of overwriting it.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_WORKSPACE_ID`, `INVALID_NAME`, `INVALID_PAYLOAD`, `INVALID_CHECKSUM`, `INVALID_VERSION` | A field is missing or invalid. The payload limit is 1,750,000 characters. |
| 400 | `CHECKSUM_MISMATCH` | The payload does not match its checksum. |
| 403 | `FORBIDDEN` | The role does not permit uploads. |
| 403 | `WORKSPACE_QUOTA_EXCEEDED` | The account has the maximum number of copies. `limit` holds that number. |
| 403 | `STORAGE_QUOTA_EXCEEDED` | The upload exceeds the storage of the account that created the copy. `limit` holds the bytes. |
| 404 | `NOT_FOUND` | The selected copy does not exist, or no longer exists although `baseVersion` is above 0. |
| 409 | `VERSION_CONFLICT` | Another device uploaded first. `currentVersion` holds the stored version. |

`DELETE /api/sync/workspaces/:id` removes the copy, its history and its memberships for everyone. Workspaces in browsers are not affected. Only an owner can do this. Returns `200` with `{ "status": "deleted" }`, `403 FORBIDDEN` or `404 NOT_FOUND`.

`GET /api/sync/workspaces/:id/events?limit=50` returns `200` with `{ events }`. The gateway keeps the last 200 events per copy.

`GET /api/sync/organizations/:id/members` returns `200` with `{ members: [{ email, role, createdAt, updatedAt }] }`.

`PUT /api/sync/organizations/:id/members/:email` with `{ role }` adds or changes a member and returns `200` with `{ "status": "updated" }`.

`DELETE /api/sync/organizations/:id/members/:email` removes a member and returns `200` with `{ "status": "removed" }`. Owners and administrators can remove others; only an owner can remove an owner. Every member can remove itself to leave.

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `INVALID_EMAIL`, `INVALID_ROLE` | Only for `PUT`. |
| 403 | `FORBIDDEN` | The role does not permit this change. |
| 404 | `MEMBER_NOT_FOUND` | Only for `DELETE`: the account is not a member. |
| 409 | `LAST_OWNER_REQUIRED` | An organization keeps at least one owner. Delete the copy instead. |
| 409 | `MEMBER_LIMIT_REACHED` | Only for `PUT`: at most 100 members. |

### Limits

`SYNC_MAX_WORKSPACES_PER_ACCOUNT`, `SYNC_MAX_BYTES_PER_ACCOUNT` and `SYNC_WRITES_PER_MINUTE` configure the limits; see [`server/.env.example`](../../server/.env.example). Storage counts for the account that created a copy, whoever uploads to it. An account that is over a lowered limit keeps its copies and can still upload smaller versions.
