# InfraBinder

**A self-hosted workspace for infrastructure documentation and IT operations.**

Keep sites, assets, networks, services, runbooks and evidence together for each client or environment. InfraBinder gives support teams a place to find operational context, capture changes and see which records need review.

[Explore the live demo](https://infrabinder.itworx.tech/) · [Self-host with Docker](#quick-start-with-docker) · [Architecture](docs/reference/ARCHITECTURE_GUIDE.md) · [Changelog](CHANGELOG.md)

![InfraBinder workspace showing records that need attention and links between operational objects](docs/screenshots/workspace-overview.webp)

## See InfraBinder in action

The screenshots show the built-in demo and its fictional organisations.

### Prioritise work by workspace

Start in **Needs attention** to find stale records, missing documentation and items to review. The operational map links assets, sites, services and runbooks, so the next step stays close to the context.

### Document infrastructure in place

Use **Sites & Locations** to give devices a physical home, from an office or warehouse down to a room or rack. Follow those links during maintenance or switch to **Field Mode** for compact lookups on site.

![InfraBinder Sites and Locations view showing site records for a fictional organisation](docs/screenshots/sites-and-locations.webp)

### Find a device without leaving your workflow

Open the command palette with **Ctrl+K** or **⌘K**. Look up a device, site, service or procedure by name and jump to its record.

![InfraBinder command palette showing search results for a documented network device](docs/screenshots/command-search.webp)

## What you can do

| Task | Where to start |
| --- | --- |
| Review missing or aging documentation | **Overview** and **Needs attention** |
| Record a change, note or attachment | **Capture Inbox** |
| Link an asset to its site, service or network | **Assets**, **Sites & Locations**, **Services** or **Network** |
| Follow a repeatable support procedure | **Runbooks** |
| Hand over an environment or recover previous work | **Documentation**, workspace exports and encrypted sync |

## Quick start with Docker

Docker Compose is the recommended self-hosted setup. It runs the web app, Nginx and the authenticated Express gateway as one hardened, non-root, read-only container.

```bash
git clone https://github.com/Jens-ITWorx/InfraBinder.git
cd InfraBinder
cp .env.example .env               # then edit .env, see below
docker volume create infrabinder-auth-state
docker network create infrabinder-local-net
docker compose up -d --build
```

The demo is then available at `http://localhost:1215/`. Use your reverse proxy's public HTTPS address for authenticated sessions.

In `.env`:

- set `PUBLIC_APP_URL` and `CORS_ORIGIN` to the same public HTTPS origin;
- generate a unique `SESSION_SECRET`, for example with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`;
- set `LOCAL_AUTH_ENABLED=false` for demo-only or Entra-only installations, or supply your administrator email and a bcrypt password hash (in single quotes) to enable local sign-in.

### Configuration

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | Strong secret used to sign sessions; mandatory in production |
| `SESSION_COOKIE_SECURE` | Must be `true` behind production HTTPS |
| `PUBLIC_APP_URL` | Canonical HTTPS URL and Entra redirect origin |
| `CORS_ORIGIN` | Explicit browser origins allowed to call the gateway |
| `LOCAL_AUTH_ENABLED` | Enables or disables the built-in local sign-in flow |
| `LOCAL_ADMIN_EMAIL` | Built-in local administrator identity |
| `LOCAL_ADMIN_PASSWORD_HASH` | bcrypt password hash; never store a plaintext password |
| `ENTRA_TENANT_ID` | Microsoft Entra tenant allowed to issue tokens |
| `ENTRA_CLIENT_ID` | Registered Entra application (client) ID |
| `ENTRA_ALLOWED_EMAILS` | Explicit accounts permitted to sign in |
| `HOMELAB_ALLOWED_EMAILS` | Accounts entitled to the protected Homelab workspace |
| `HOMELAB_DATASET_PATH` | Absolute path to the private Homelab JSON file outside the repository |
| `ALLOW_DEMO_ENTRA` | Permanently `true`: the public demo entrypoint is a product requirement |
| `STATE_DIR` | Persistent gateway directory containing SQLite state and backups |
| `TRUSTED_PROXY_RANGES` | Reverse proxies that may report the visitor's address: `docker` (default, a proxy on the same Docker host), `private`, `none` or a list of addresses |
| `SESSION_COOKIE_NAME`, `SESSION_TTL_SECONDS`, `SESSION_IDLE_TIMEOUT_SECONDS` | Session cookie name, maximum sign-in time and time without activity |
| `SYNC_MAX_WORKSPACES_PER_ACCOUNT`, `SYNC_MAX_BYTES_PER_ACCOUNT`, `SYNC_WRITES_PER_MINUTE` | Limits for encrypted workspace synchronization |
| `PREDEPLOY_BACKUP_KEEP` | Number of verified pre-upgrade snapshots to keep; `0` keeps all |

All supported settings and their secure defaults are documented in [`.env.example`](.env.example) for Docker Compose and [`server/.env.example`](server/.env.example) for the gateway itself.

### Upgrading

Back up the gateway first; the new container only starts when that succeeded:

```bash
git pull
docker compose build && docker compose run --rm --no-deps predeploy-backup && docker compose up -d
```

### Private Homelab data

Keep real Homelab data outside Git and mount it read-only, for example through a local `compose.private.yml` (already excluded by `.gitignore`):

```yaml
services:
  infrabinder:
    environment:
      HOMELAB_DATASET_PATH: /run/secrets/infrabinder-homelab.json
    volumes:
      - /private/host/path/homelab-data.json:/run/secrets/infrabinder-homelab.json:ro
```

Start with `docker compose -f docker-compose.yml -f compose.private.yml up -d --build`. If the file is absent or invalid, entitled requests fail closed with HTTP 503; the public demo keeps working with fictitious data.

For recovery and data retention, see the [backup and restore runbook](docs/operations/BACKUP_RESTORE_RUNBOOK.md).

## Development

Requirements: Node.js 24 LTS and npm.

```bash
npm ci
npm --prefix server ci
npm --prefix server run dev
```

In a second terminal:

```bash
npm run dev
```

Open `http://localhost:5173/` and choose **Explore the demo**. Vite proxies `/api` to the development gateway on port 4000. The gateway uses development defaults when `server/.env` is absent; the example environment files describe production settings.

Tech stack: React 19, TypeScript, Vite, Tailwind CSS, an Express gateway, browser-local IndexedDB and transactional SQLite (`node:sqlite`).

## Where data lives

InfraBinder uses a hybrid local-first model:

- Working workspace data is stored in the current browser profile, using IndexedDB where available.
- The gateway stores account profiles, session state, API-key hashes, security events and encrypted synchronization payloads in transactional SQLite.
- Synchronized workspace contents are encrypted in the browser before upload. The gateway only sees minimal workspace metadata, ciphertext and its checksum.
- The protected Homelab dataset is only returned after authentication and entitlement checks.
- JSON is the portable backup and restore format. Attachment JSON contains metadata only.
- Documentation ZIP packs can contain attachment files while their browser-local blobs are still available.

Working data in the browser is **not encrypted**: whoever can use the browser profile can read it. Use disk encryption and a separate browser or operating system account per operator.

InfraBinder keeps working without a connection. After the first visit every view is available offline, and your own workspaces can be opened for up to 30 days after the last sign-in in that browser. Protected Homelab data, synchronization and account settings need the gateway. Signing out ends offline access in every tab.

Clearing browser data, replacing a browser profile or losing the encryption passphrase can make local or encrypted data unavailable.

> [!IMPORTANT]
> Download an all-data JSON backup before clearing browser storage, changing profiles, importing a replacement backup or restoring sample data.

### Never store credentials

Do not enter passwords, API keys, private keys, tokens, recovery codes or other secrets as documentation. Record where a credential is managed and who owns it. InfraBinder includes secret-like input guardrails, but it is not a password manager or compliance scanner.

### Upgrading to 2.16

The public demo and simulated Entra demo start with separate fictitious workspaces. An entitled Entra session keeps the original browser store. The first regular authenticated session copies existing non-Homelab records, their attachment files and permitted rollback snapshots to a separate store; subsequent edits stay in their respective stores.

Existing Homelab integration keys must be rotated from an entitled Entra session after the gateway upgrade. See [Gateway API and key rotation](docs/reference/API.md).

## Backups, synchronization and recovery

- **Workspace JSON** moves or preserves one environment.
- **All-data JSON** is the safety net before migrations, imports or browser-profile changes.
- **Encrypted backup export** protects the downloaded file itself with a passphrase.
- **Encrypted workspace synchronization** provides explicit, versioned exchange between authenticated users or devices.
- **Documentation ZIP packs** produce readable handovers and operational snapshots.
- **Gateway SQLite** is backed up separately with the verified procedure in the [backup and restore runbook](docs/operations/BACKUP_RESTORE_RUNBOOK.md).

Import preview and conflict checks run before data is applied. Stale synchronization uploads are rejected. The browser keeps the version it last uploaded or explicitly applied; in a new browser, pull, verify and apply the server copy before uploading changes.

## Testing and release gate

```bash
npm test                     # unit tests of the web app (Vitest)
npm run test:server          # gateway tests
npm run test:gates           # tests of the quality gates themselves
npm run test:release         # tests of the Unraid release executor (Python 3)
npm run typecheck            # web app types
npm run lint                 # oxlint
npm run verify               # full gate: all checks, tests, typechecks, lint, build and browser QA
npm run qa:forms-matrix      # persisted-field coverage across editor families
npm run qa:editors           # unsaved changes, Back button, filters, lists and file choice
npm run qa:workspace-sync    # encrypted sync, conflict and recovery in two browser profiles
npm run scan:secrets         # repository secret-pattern scan
npm run check:architecture   # dependency and circular-import boundaries
npm run check:selfhost       # container and self-host hardening checks
npm run check:public-release # no private data, AI tooling files or env files in the tree
npm run check:image          # builds and starts the container image (needs Docker)
npm run release:artifact     # reproducible release archive and checksum
```

The browser QA matrix (Playwright) covers desktop and mobile navigation, accessibility, CRUD flows, forms, imports, encrypted backups, attachments, documents, exports, field mode, search, workspace isolation and recovery behaviour.

## Project layout

```text
src/            React web app (app shell, features, shared components, domain logic)
server/         Express authentication and Homelab gateway (SQLite state)
public/         Static assets, PWA manifest and service worker
docker/         Nginx and supervisord configuration for the container image
scripts/        Browser QA, release checks and deployment helpers
unraid/         Unraid container template and icon
docs/           Operations guides, reference, design notes and release history
```

## Product boundaries

InfraBinder intentionally does not:

- discover, poll or monitor infrastructure automatically;
- execute commands or configuration changes;
- create tickets or send operational notifications;
- store credentials or replace a password manager;
- silently synchronize or merge concurrent edits;
- replace a full CMDB, IPAM/DCIM or accounting platform;
- promise field-level multi-user conflict resolution.

These boundaries keep the platform focused on trustworthy, human-reviewed operational documentation.

## Status

Current application version: **InfraBinder v2.16.0**.

The sample workspaces and screenshots use fictitious organisations and data. Private Homelab content is never stored in this repository.

## Licence

Copyright © 2026 ITWorx.

InfraBinder is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a network service, you must make the corresponding source available to its users.
