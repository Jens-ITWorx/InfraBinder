# InfraBinder

**Operational infrastructure knowledge that stays understandable, reviewable and ready for handover.**

InfraBinder is a self-hosted documentation platform for IT support, infrastructure and MSP teams. It keeps assets, networks, sites, services, procedures, evidence and ownership together per customer or environment, without trying to become a monitoring system, ticketing tool or password manager.

[Live demo](https://infrabinder.itworx.tech/) · [Documentation](docs/reference/ARCHITECTURE_GUIDE.md) · [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Licence](LICENSE)

![InfraBinder workspace portfolio](docs/screenshots/workspaces.png)

## Contents

- [Features](#features)
- [Product tour](#product-tour)
- [Quick start with Docker](#quick-start-with-docker)
- [Development](#development)
- [Where data lives](#where-data-lives)
- [Backups, synchronization and recovery](#backups-synchronization-and-recovery)
- [Testing and release gate](#testing-and-release-gate)
- [Project layout](#project-layout)
- [Product boundaries](#product-boundaries)
- [Licence](#licence)

## Features

- **One workspace per environment** keeps customer, internal and lab documentation isolated.
- **Operational context, not just inventory** connects assets, sites, network records, services, procedures, issues and evidence.
- **A clear review queue** highlights stale documentation, missing information, renewals and capture notes.
- **Fast field access** provides compact lookup, quick capture and photo or evidence attachment.
- **Practical handovers** generate Markdown documents, reports and readable ZIP packs.
- **Local-first ownership** keeps working data in the browser and supports portable JSON backups.
- **Optional encrypted synchronization** stores only ciphertext on the authenticated gateway, with roles, version checks and audit history.
- **Microsoft Entra ID or local authentication** protects private deployments without placing workspace content in identity tokens.

| Area | What it is for |
| --- | --- |
| Workspaces | Isolated customer, internal and lab environments |
| Overview | Attention queue, coverage signals and operational shortcuts |
| Assets | Devices, servers and infrastructure inventory context |
| Sites & Locations | Physical and logical place hierarchy |
| Network | VLANs, subnets, IP registry, switches, ports, patching, Wi-Fi and racks |
| Services | Ownership, criticality, dependencies and escalation context |
| Procedures | Runbooks with prerequisites, checks, rollback and verification |
| Known Issues | Reusable symptoms, impact, workarounds and resolutions |
| Capture Inbox | Fast notes and evidence that can be triaged into structured records |
| Vendors & Renewals | Contacts, licences, contracts, costs and renewal dates |
| Documentation Center | Generated documents, versions, review state and pack history |
| Templates | Reusable workspace, service, procedure and document starters |
| Search & Saved Views | Workspace-scoped retrieval, tags and recurring filters |
| Settings & Safety | Backups, encrypted sync, integrity reports and review defaults |

## Product tour

### Secure entry

The public **Explore the demo** entrypoint is always available alongside Microsoft Entra ID. Demo sessions are limited to fictitious demo workspaces; the protected Homelab workspace requires an allowlisted Entra account.

![InfraBinder sign-in](docs/screenshots/login.png)

### Start with what needs attention

The workspace dashboard turns documentation into an operational queue. It surfaces capture notes, network gaps, active assets, sites, services and review work before you browse individual modules.

![InfraBinder operational dashboard](docs/screenshots/dashboard.png)

### Keep sites and locations distinct

Sites are parent environments such as offices, warehouses or virtual estates. Locations are rooms, zones and racks inside those sites. Separate groups, category filters, parent labels and coverage indicators make the hierarchy visible at a glance.

![InfraBinder sites and locations](docs/screenshots/sites-locations.png)

### Synchronize without giving the server plaintext

Authenticated users can create an end-to-end encrypted workspace copy from **Settings → Advanced**. Owners and administrators manage membership; editors publish updates; reviewers, field technicians and viewers retrieve permitted copies. Every write carries an expected workspace version, so another device cannot silently overwrite newer work.

![InfraBinder encrypted workspace synchronization](docs/screenshots/encrypted-sync.png)

> [!IMPORTANT]
> The synchronization passphrase never leaves the browser and cannot be recovered by the server. Store it in your password manager.

### Recommended daily workflow

1. Select the correct workspace from the top bar.
2. Open **Overview** and handle **Needs attention**.
3. Process new notes and evidence in the **Capture Inbox**.
4. Search before creating a record to avoid duplicates.
5. Link assets, services, sites, locations, procedures and network objects.
6. Mark documentation as reviewed only after checking it against reality.
7. Export a workspace backup after meaningful changes, or publish an encrypted synchronized version.

For work at a rack, office or customer site, switch to **Field Mode** for compact lookup and evidence capture.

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

All supported settings and their secure defaults are documented in [`server/.env.example`](server/.env.example).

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

For backup and restore, see the [operations guide](docs/operations/BACKUP_RESTORE_RUNBOOK.md).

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

Clearing browser data, replacing a browser profile or losing the encryption passphrase can make local or encrypted data unavailable. On shared computers, use a separate browser profile per operator.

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
npm test                     # unit and gateway tests (Vitest)
npm run typecheck            # web app types
npm run lint                 # oxlint
npm run verify               # full gate: tests, typechecks, lint, build and browser QA
npm run qa:forms-matrix      # persisted-field coverage across editor families
npm run qa:workspace-sync    # encrypted sync, conflict and recovery in two browser profiles
npm run scan:secrets         # repository secret-pattern scan
npm run check:architecture   # dependency and circular-import boundaries
npm run check:selfhost       # container and self-host hardening checks
npm run check:public-release # no private data, AI tooling files or env files in the tree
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
