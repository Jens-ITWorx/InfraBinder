# ADR-001 — Hybrid local-first storage and authenticated gateway

Status: accepted. Date: 2026-07-29. Applies from: InfraBinder 2.15.

## Context

InfraBinder began as a browser-only documentation tool. The product now also needs identity-bound Homelab access, revocable sessions, profiles, API keys and security auditing. Browser-local workspaces remain valuable because they are portable, offline-capable and avoid silently centralising customer documentation.

## Decision

Keep operational workspace data local-first in IndexedDB and use portable JSON/ZIP exports. Use an Express gateway with SQLite as the default transactional account store for single-instance self-hosting. The gateway owns profiles, password overrides, session revocation, hashed API keys and security events. Protected Homelab data is returned only after session entitlement or a correctly scoped API key.

Legacy `app-state.json` profiles migrate automatically and transactionally. The original file is renamed to `.migrated` only after a successful commit. Corrupt legacy data stops migration instead of producing an empty store.

## Consequences

- Operators must back up browser workspaces and gateway state separately.
- SQLite supports the intended single-instance Unraid deployment. Horizontal replicas require a future PostgreSQL adapter and shared workspace strategy; this is not implied by the current product.
- API keys can automate explicitly exposed gateway APIs but do not grant access to browser-local documentation.
- Profile preferences may sync through the gateway, while workspace data remains browser-bound.

## Rejected alternatives

- Continuing synchronous JSON storage: insufficient atomicity, constraints and concurrency safety.
- Moving all workspace data server-side in this release: incompatible with existing local-first expectations and migration risk.
- Claiming PostgreSQL support without an exercised adapter: misleading and operationally unsafe.
