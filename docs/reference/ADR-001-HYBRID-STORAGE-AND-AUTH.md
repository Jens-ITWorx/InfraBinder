# ADR-001 — Hybrid local-first storage and authenticated gateway

Status: accepted. Date: 2026-07-29. Applies from: InfraBinder 2.15. Amended: 2026-12-24 (schema 6).

## Context

InfraBinder began as a browser-only documentation tool. The product now also needs identity-bound Homelab access, revocable sessions, profiles, API keys and security auditing. Browser-local workspaces remain valuable because they are portable, offline-capable and avoid silently centralising customer documentation.

## Decision

Keep operational workspace data local-first in IndexedDB and use portable JSON/ZIP exports. Use an Express gateway with SQLite as the default transactional account store for single-instance self-hosting. The gateway owns profiles, password overrides, session revocation, hashed API keys and security events. Protected Homelab data is returned only after session entitlement or a correctly scoped API key.

Legacy `app-state.json` profiles migrate automatically and transactionally. The original file is renamed to `.migrated` only after a successful commit. Corrupt legacy data stops migration instead of producing an empty store.

## Amendment: schema 6

Schema 6 only adds columns, tables and indexes. It migrates automatically when the gateway starts.

- **Workspace ids are scoped to an organization.** They used to be unique across the gateway, so the first account to upload `ws-acme` blocked that id for everyone. `synced_workspaces.id` stays an internal key and the new `workspace_key` holds the id the browser uses. Existing rows keep their id, members, version and history. An account's own copy goes before copies shared with it, and a later invitation never changes which copy a browser uses.
- **Storage counts for the account that created a copy** (`organizations.created_by`), also when members upload or the creator leaves. Counting it for the current owner would let an account pass its data on to somebody else's quota.
- **Deleted copies leave a version number behind**, because browsers only compare version numbers and could otherwise overwrite a copy that was created again.
- **Entra accounts are bound to `tid` and `oid`.** Microsoft can reassign `preferred_username`, so it only selects the profile at the first sign-in. Profiles, API keys and memberships stay keyed by email address: rekeying them would touch every table without a benefit for a single-tenant installation. The remaining assumption is that the first account to sign in with an address after the upgrade is the rightful one. An operator can remove a link with `entra-unbind`.
- **The configured password hash is compared at startup.** A password changed in the interface overrides `LOCAL_ADMIN_PASSWORD_HASH` only until the operator configures a different hash.

An older release ignores the additions but does not know the scoped ids. Restore the snapshot from before the upgrade when returning to a release with schema 5.

## Consequences

- Operators must back up browser workspaces and gateway state separately.
- SQLite supports the intended single-instance Unraid deployment. Horizontal replicas require a future PostgreSQL adapter and shared workspace strategy; this is not implied by the current product.
- API keys can automate explicitly exposed gateway APIs but do not grant access to browser-local documentation.
- Profile preferences may sync through the gateway. Workspace data remains browser-bound, except for the encrypted copies a user explicitly synchronizes.

## Rejected alternatives

- Continuing synchronous JSON storage: insufficient atomicity, constraints and concurrency safety.
- Moving all workspace data server-side in this release: incompatible with existing local-first expectations and migration risk.
- Claiming PostgreSQL support without an exercised adapter: misleading and operationally unsafe.
