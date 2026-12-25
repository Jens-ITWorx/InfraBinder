# Changelog

All notable InfraBinder changes are tracked here. Workspace documentation is local-first; authenticated gateway state is stored transactionally.

## Unreleased

### Data safety

- Two open tabs no longer overwrite each other. Saves are merged per record, and a save that fails keeps its place in the status bar with a "Try again" button instead of disappearing.
- Data that cannot be read is never replaced by sample data. InfraBinder stops, overwrites nothing and says what to do.
- A rollback copy is now made before every import, CSV import, applied synchronization and sample restore. The copies live next to the data instead of in the 5 MB settings store.
- Restoring a full backup brings back exactly that backup. "Merge" adds and updates records and reports what it kept; importing the same file twice adds nothing twice.
- Deleting a record also deletes what belongs to it, such as the locations of a site, and the confirmation says so beforehand. Moving a location or rack moves the assets in it.
- Pulling a synchronized workspace keeps the records that were changed in this browser, instead of replacing the whole workspace.
- Attachment cleanup leaves files alone that a rollback copy still refers to, and storage details count files that are missing from this browser.

### Everyday use

- A click right after opening another page is no longer lost. The new page used to ignore clicks for about a quarter of a second.
- A status message always stays for its full time. The timer of the previous message could remove it almost at once.

### Client separation and secrets

- Generated documents, packs, exports and the assistant only contain records of the chosen workspace. Links to records of another workspace are dropped on import and save.
- Recognise secret values instead of the words around them: "the password is in 1Password" is accepted, "password: Winter2026!" is not. The same check covers every form, import, capture note, attachment description and export.
- Signing out closes the workspace in every tab. Protected Homelab data leaves the browser at sign-out, after offering a copy, and as soon as an account loses access to it.

### Offline and sign-in

- Open your own workspaces when the gateway is unreachable, for up to 30 days after the last sign-in in that browser.
- Every view of a release is stored for offline use during the first visit, not only the views you happened to open. Files of earlier releases are removed.

### Tools

- Rewrite document generation: every document type and scope has its own content, empty sections say what is missing, and printing works for every document. Regenerating shows the differences before it saves.
- Apply custom templates with real workspace data, and generate documentation packs with only the chosen sections, also inside the network tables and gap lists. Documents of different templates for the same record are kept apart.
- Import locations from CSV, with the site they belong to. The template and export packs have a file for them.
- CSV import shows per row what will happen, recognises records that already exist, reports unknown names and columns, and reads back InfraBinder's own CSV exports without losses. For every field you choose the column to read, or not to import it. A network row that names a port nobody documented is imported without its cable, and says so.
- Calculate IPv4 and IPv6 subnets, warn about overlapping ranges and addresses outside their subnet, and document a cable between a switch port and a patch port from both ends.
- Search finds serial numbers, MAC addresses in any notation and mail addresses, can filter without a search term, and opens the record itself, including capture notes, documents, command snippets and archived records.
- Turn a capture note into any supported record without losing its text, link or evidence.
- Add tags to records in the editors, show notes on assets, licenses and contracts, and make every "Add info" button open the editor.
- A review interval counts from the last review, overdue items come first, and licenses that need no renewal are no longer reported.

### Interface

- Dialogs, editors and the command palette use the browser's own modal dialog: the page behind them is inactive and focus returns to where it was. Closing an editor with unsaved changes asks first, and so does the Back button of the browser.
- Editors only fill in a site, location, vendor or rack when there is one to choose from. "Add unit" uses the open rack, Enter adds an item to a list instead of saving the record, and an item you typed or picked but did not add is saved as well.
- Opening a record from search or the command palette clears filters that would hide it, selects it once and then leaves your own selection alone.
- The command palette keeps the chosen command in sight and announces it to screen readers.
- A chosen attachment no longer moves along to the next record, and the same file can be chosen again after it was corrected.

### Gateway

- Malformed or oversized requests and storage errors return an error instead of stopping the gateway.
- Guessing a password no longer locks the owner out: limits apply per address, and `TRUSTED_PROXY_RANGES` decides which proxies may report that address. By default that is only a proxy on the same Docker host.
- Outsiders can no longer push the events of an account out of the security log.
- Bind Entra accounts to their object id at the first sign-in, so a reassigned mail address does not open somebody else's account. A new password hash in the environment replaces a password set in the interface.
- Manage synchronized copies: choose between shared copies, change or remove members, and delete a server copy. Limits per account are set with the `SYNC_*` variables.
- Restore includes changes from the write-ahead log in its safety copy and refuses to run while the gateway uses the database. SQLite schema 6.

### Deployment

- The release executor rolls back on any interruption after the gateway stopped, and `prune` removes old releases while it keeps the running one and its rollback target.
- The release executor can also back up a gateway that closed its database cleanly. Without this the release after this one, and any rollback, would stop at the backup.
- The container stops when the gateway cannot be kept running, so Docker restarts it. Container logs are limited in size.
- Upgrades start with an explicit verified backup step. Older snapshots are removed (`PREDEPLOY_BACKUP_KEEP`).
- HSTS no longer covers subdomains. The Unraid template has its data volume and required settings, and the image build supports ARM64.
- `npm run verify` and both CI workflows include every gate, the release executor tests and an image smoke test. Browser checks fail when no browser is available instead of being skipped.

### Interface refresh

- Give the interface a cinematic finish: Red Hat Display for titles and figures, a deeper ink base, title plates with a light streak in the page colour, and frames with a lit edge and soft depth. The overview opens with a health dial and a relationship map drawn on a blueprint grid, with beams in the colours of the layers they connect.
- Keep the selected command palette result readable in the dark theme, and refresh the README screenshots for the new interface. Release deployments now wait for the gateway to stop before checking its state volume.
- Fix mobile overview clipping, review filters and duplicate network counts. Scale health by coverage and make review rows searchable and actionable.
- Add workspace pinning, sorting, compact cards, direct backup access and deferred application loading.

- License InfraBinder under the GNU Affero General Public License v3.0.
- Reorganize the documentation into operations, reference, design and history sections with a documentation index.
- Remove internal planning documents and AI assistant instruction files; the public-release check now rejects them.
- Move the permanent demo and Homelab product requirements into the contributing guide.
- Redesign the interface as "Archive & signal": a deep graphite base with a copper focus accent and a cyan system accent, hairline frames, numbered sections and a dark theme by default. The light theme remains available.
- Replace the overview with a relationship map of the real chain (Capture → Sites → Locations → Assets → Services → Procedures, with Network, Vendors and Known issues). It adds focus lenses on keys 1–5, a node and lens inspector, and `Esc` to close.
- Derive every attention count from a single attention model, so the overview, navigation counts, status strip and lenses always add up. Remove the hard-coded Known Issues quality score and align renewal, review and integrity counts with their summaries.
- Add a fixed status strip with workspace state, health and backup status, save messages, and switches for motion, presentation mode and theme. The navigation rail can be collapsed. On pages outside a workspace the strip names the workspace its figures belong to.
- Open records straight from the overview: lens and inspector rows link to the record, and link rows in a layer inspector jump to the neighbouring layer. The map now carries a line legend, and an empty workspace shows its first steps inside the map.
- Show the computed attention total and health on every workspace card instead of only the free-text note.
- Score user records for documentation quality like the other record types, and show "—" instead of a percentage for a workspace without records.
- Build the attention model once per change and share it with the overview. The integrity scan is cached per data snapshot and site and location coverage is indexed, so a workspace with several hundred assets recalculates in about a tenth of the time.
- Turn the summaries of the review queue (renamed from Missing Information to match the navigation), capture inbox, settings and vendors into one signal strip each. Review items are ordered by urgency, critical gaps come first and each gap card has a single "Open" action.
- Give every record family a muted colour of its own: sage for places, steel blue for assets, lavender for network, mauve for services, moss for knowledge and sand for people and vendors. The colour and icon return in the navigation, page titles, relationship map, list rows, review queue, search results and linked-record labels. Copper stays for actions, cyan for "in order", amber and red only for findings.
- Move the base from near-black to slate graphite with clearer surface layers, and the light theme from cream to neutral paper.
- Open the navigation groups by default (Tools & Settings opens when needed), drop the group numbers and keep every page reachable in the icon-only rail.
- Show what each finding on the overview means: each check gets an icon, its explanation and a direct link. The health badge carries a small meter, and map layers show their icon and colour.
- Read labels in the text face instead of monospace capitals; monospace stays for addresses, serials and codes. Record facts sit on hairlines instead of a box per value, and the list header no longer shows an icon that looked clickable but did nothing.
- Mark selected tabs and list rows in the colour of the page instead of a filled block.
- Add motion that respects the motion switch and reduced-motion settings: view transitions between pages, slide-in and slide-out of the activity drawer, inspectors that rise in, counting figures that flash once on change, a lens wave along the chain, corner accents that draw in and a gradual ambient glow when the system state changes. With motion off, every animation jumps straight to its end state.
- Add crosshairs to the bar, stacked and dial charts, and loading skeletons in the shape of the view that is loading.
- Keep keyboard focus inside the activity drawer, and show how many of the recorded changes it lists.
- Add a next-step action to empty asset, service, procedure, known-issue, rack, vendor, license and contract lists.
- Remove the previous dashboard panels, signal map, topology illustration and intelligence banner, together with about 120 CSS rules nothing used any more.

## 2.16.0 - Workspace and gateway readiness

- Refresh the workspace portfolio, dashboard and network inventory for desktop and field use. Add workspace filtering, network registry filtering and direct workspace switching from the mobile menu.
- Separate demo databases, settings, attachment files and search history from authenticated browser data. Migrate regular browser records without exposing protected Homelab content.
- Require an allowlisted Entra session to access Homelab or delegate Homelab reads. Rotate existing Homelab integration keys from an entitled Entra session after upgrading to SQLite schema 5.
- Group key permissions and expiration with key creation, support scoped read-only profile requests and report failed account actions.
- Prepare fresh Docker volumes for the non-root gateway and clarify first-install and development configuration.

- Added optional end-to-end encrypted workspace synchronization through the authenticated gateway.
- Added organization memberships with owner, administrator, editor, reviewer, field-technician and viewer roles.
- Added optimistic workspace versions, explicit conflict handling, payload integrity verification and synchronization audit history.
- Added a guarded pull-and-apply workflow; encryption passphrases remain browser-only and unrecoverable by the server.
- Preserve the accepted sync version across refreshes and reloads. A new browser must pull and apply the remote copy before updating it.
- Added browser QA for encrypted upload, conflict rejection, recovery and resynchronization across two browser profiles.
- Added a predeploy backup and SQLite rollback regression test and documented the recovery procedure.
- Updated Express 4 and its request dependencies, and refreshed Vite and Vitest to resolve npm audit findings.
- Advanced the gateway SQLite schema to version 4 with transactional migrations and coverage for tenant isolation and stale-write rejection.

## 2.15.1 - 2026-07-29

- Harden the Unraid runtime with a pinned Node 24 base, fixed non-root UID/GID, read-only root filesystem, dropped capabilities and transactional container rollback.
- Remove package managers and development dependencies from the runtime image; final Trivy image/secret scan reports zero findings.
- Keep the public demo available in production while deriving protected Homelab entitlement exclusively on the server.
- Make SQLite restore remove stale WAL/SHM sidecars, preventing post-backup changes from replaying after restore.
- Replace popup-based Entra authentication with a full-page redirect/callback flow and cover login, tenant validation, refresh persistence, logout and re-login.
- Generalize Unraid, persistence, backup/restore, TLS, proxy, security and performance guidance for self-hosted operators.

## 2.15.1 - Runtime Hardening

- Run the production container as fixed UID/GID 10001 with a read-only root filesystem and all Linux capabilities dropped.
- Serve Nginx on unprivileged container port 8080 while preserving the established Unraid host port 1215.
- Build immutable commit-tagged images with OCI version/revision metadata and retain prior images for rollback.
- Require the persistent production environment file and perform clean, pulled, no-cache release builds.
- Extend container health to require both liveness and storage readiness.
- Remove unused npm/yarn tooling from the runtime image to eliminate package-manager CVEs and reduce attack surface.
- Keep the permanent fictitious public demo independent from protected Homelab authentication and authorization.

## 2.15.0 - Production Foundation

- Made production configuration fail closed for weak session secrets, insecure cookies, Local Auth without an explicit bcrypt hash, demo Entra and non-HTTPS public URLs.
- Added login throttling, progressive lockout, trusted-origin enforcement, request IDs, structured logs, security events, revocable sessions, logout-all and inactivity expiration.
- Replaced synchronous gateway JSON writes with transactional SQLite, automatic legacy profile migration, schema readiness, online backup, integrity verification and restore tooling.
- Completed hashed, scoped, workspace-bound API keys with expiry, last-used timestamps, rotation, revocation and Bearer authentication for protected Homelab reads.
- Added stable workspace/module URLs, object-focus links, browser back/forward support and a recovery-oriented not-found state.
- Grouped Network navigation into Overview, Addressing, Physical, Wireless & Edge and Issues while preserving detailed tools and the last-used section.
- Made compact density effective, removed non-functional preference choices, repaired document metadata fallback and corrected workspace pluralisation.
- Added a top-level UI recovery boundary, Node 24 LTS, HSTS, camera-aware permissions policy, read-only container filesystem settings and separate liveness/readiness.
- Added gateway integration/security tests, SQLite migration/backup/rotation tests, gateway-backed browser QA and enforceable bundle budgets.
- Replaced outdated security and Unraid guidance and added architecture and backup/restore runbooks.

- Added a sign-in screen (local password + Microsoft Entra ID, with a demo Entra fallback) and a user profile/settings page, adapted from the Stitch visual foundation.
- Added an authentication + Homelab data gateway (`server/`, Node/Express) that verifies the local administrator password (bcrypt) and validates real Entra ID tokens (tenant JWKS, issuer, audience, `tid`).
- Bound Homelab access to the environment: the private dataset is served only to entitled accounts; all other identities remain limited to fictitious demo workspaces.
- Removed the Homelab dataset from the client bundle. The SPA fetches it from `/api/homelab/data` after sign-in and injects it locally only for entitled accounts; it is purged on sign-out or for restricted accounts. Added a build-time check that Homelab data markers are absent from the client bundle.
- Split the client seed into a demo-only seed (`createDemoSeedData`) used at runtime and the full seed (including Homelab, `createSeedData`) used only by tests and the server.
- Added profile management (name, title, avatar, workspace preferences), a local-account password change, and API key generation/revocation via the gateway.
- Expanded the demo workspaces (CarePlus, Internal IT, Nova, Sample MSP) with realistic users, assets, services, procedures, known issues, vendors, licenses, contracts and network objects so demos feel fuller.
- Added a same-origin `/api` nginx proxy and an `infrabinder-auth` service to docker-compose so the gateway ships alongside the static frontend.
- Added protected Homelab support for operator-managed infrastructure records, runbooks, saved views and operational checklists.
- Moved all real Homelab inventory and enrichment data out of the repository; deployments load an explicitly configured external dataset after server-side entitlement checks.
- Removed the production Vite chunk-size warning by lazy-loading bundled seed data and built-in template restore data outside the initial app chunk.
- Added workspace-scoped search and documentation-pack regression tests using fictitious sample data.
- Kept the Homelab inventory metadata-only: no Docker environment values, app config contents, access material, vault contents or server-side documentation storage.
- Hardened the network browser-QA IP registry edit step so it targets the active IP detail panel instead of a generic edit button.

## 2.14.1 - Release Copy Consistency

- Replaced stale Settings/About release copy with a central `APP_RELEASE_LABEL`.
- Added `npm run check:release-copy` to verify package version, app version constant, README status and changelog release entry stay aligned.
- Included the release-copy check in `npm run verify`.
- Added a visible label for the Network CSV import textarea after the accessibility gate caught the missing label.
- Added `npm run qa:operator` for a real daily-use workflow across asset lookup, evidence, search, generated documents, ZIP export, JSON import preview, Nova isolation and mobile navigation.
- Included operator workflow QA in `npm run qa:all`.
- Centralized browser-QA Chrome detection, local data reset, assertion, download and devserver shutdown helpers in `scripts/browserQaHelpers.mjs`.
- Added `npm run check:browser-qa-helpers` to keep browser-QA helper duplication from returning, and included it in `npm run verify`.
- Added `scripts/browserQaScenarios.mjs` for shared browser-QA session setup, seeded app loading, workspace opening, mobile navigation, import text entry, command palette and console assertions.
- Expanded the browser-QA helper guard so setup/page-object duplication is caught before it spreads across individual QA scripts.

## 2.14.0 - Form Field Matrix QA

- Added `npm run qa:forms-matrix` for browser-level production form field persistence coverage.
- The matrix creates and verifies site, location, asset, user, service, procedure, known issue, vendor, license, contract, network object, IP record, rack and rack-unit forms.
- The flow validates saved field values and scoped relations through downloaded workspace JSON instead of relying only on visible UI text.
- Fixed a duplicate React key warning in shared relation badges when the same relation label appears twice in one object detail panel.
- Included forms matrix QA in `npm run qa:all`.

## 2.13.0 - Accessibility Audit QA

- Added `npm run qa:accessibility` for browser-level accessibility scanning across core modules, mobile navigation and representative dialogs.
- The scan checks accessible names, form labels, duplicate visible IDs, dialog semantics and clear interactive contrast failures.
- Fixed missing labels for workspace search, archived item search, Capture Inbox note entry and Quick Capture evidence upload.
- Included accessibility QA in `npm run qa:all`.

## 2.12.0 - Pack Template Matrix Coverage

- Added unit coverage for all 256 full-workspace documentation pack include-setting combinations.
- Added unit coverage proving site handover, service runbook and missing-information pack manifests remain stable across all include-setting combinations.
- Extended `qa:exports` with an imported lean documentation pack template and real ZIP include/exclude assertions.
- Removed the remaining representative-only limitation around pack template/include-setting coverage.

## 2.11.0 - Export Artifact Integrity QA

- Added `npm run qa:exports` for browser-level inspection of real downloaded export artifacts.
- Covered full workspace, site handover, service runbook, missing-information and static documentation site ZIP exports.
- Validated ZIP filenames, Markdown metadata, `data_export.json`, metadata-only attachment JSON behavior and ACME/Nova isolation.
- Added stable Pack Builder test selectors for pack type, site scope, service scope and preview file controls.
- Included export artifact QA in `npm run qa:all`.

## 2.10.0 - CRUD Matrix QA Hardening

- Added `npm run qa:crud-matrix` for additional browser coverage around workspace lifecycle and physical network inventory editing.
- Covered workspace create/edit and delete-confirm cancel behavior.
- Covered rack create/edit/archive/restore and rack-unit create/edit/archive behavior.
- Added an explicit accessible label and test selector for the Workspaces Overview home action.
- Included CRUD matrix QA in `npm run qa:all`.

## 2.9.0 - Accessibility and Interaction QA Hardening

- Added explicit label/control associations across shared production form controls.
- Added dialog semantics and test selectors for the shared entity editor drawer and Quick Capture modal.
- Added `npm run qa:interactions` for keyboard shell checks, validation feedback, app-owned confirm cancel/execute, archive/restore and representative create flows across core editors.
- Included interaction QA in `npm run qa:all`.
- Kept the pass frontend-only and behavior-preserving: no backend, account model, API connector or product module was added.

## 2.8.0 - Import Mapping Editor

- Added source-header detection for CSV and simple JSON reference imports.
- Added manual field mapping for generic CSV/JSON imports before preview/apply.
- Added mapping suggestions for common field variants such as device labels, inventory codes, serial IDs and IPv4 fields.
- Kept imports preview-before-apply with existing validation, duplicate detection, no-secrets guardrails and workspace scoping.
- Extended integration browser QA to cover custom-header mapping import.

## 2.7.0 - Platform Readiness UX

- Added a Settings Platform Health summary covering backup readiness, browser storage, workspace isolation, export activity, attachment evidence and QA coverage.
- Added a local backup reminder interval stored in browser settings.
- Added a QA Evidence Markdown export for demos, handovers and release checks.
- Added lightweight CSV/JSON import mapping guidance for source-profile imports.
- Added accessibility polish for visible focus states and reduced-motion preferences.
- Extended product browser QA to cover Platform Health, backup reminder settings and QA Evidence export.

## 2.6.1 - Platform Audit and Roadmap Cleanup

- Removed Server Edition from the active roadmap so InfraBinder can stay focused on the local-first/self-hosted static platform.
- Added a platform audit/readiness log for ongoing functionality, QA and improvement tracking.
- Fixed the Settings/About release label to match the current Local v2.6.1 release.
- Added a design-only optional AI assistant architecture with strict no-secrets, local redaction, disabled-by-default and human-review requirements.
- Added a post-v2 roadmap execution plan that sequences local maintenance, import-first integrations and optional assistant work without adding backend/API behavior to Local v2.0.

## 2.6.0 - CSV/JSON Reference Imports

- Extended source profile imports beyond CSV to support simple JSON arrays and wrapped JSON exports using keys such as `data`, `results`, `containers`, `applications`, `monitors` and `proxy_hosts`.
- Added safe invalid-JSON preview warnings so bad pasted JSON does not crash the import view.
- Added unit tests for JSON array imports, wrapped JSON imports and invalid JSON handling.
- Extended integration browser QA to import a Uptime Kuma monitor from JSON and verify workspace search visibility.
- Kept JSON imports file-based and local-only: no live API connector, credentials, polling, sync or external mutation.

## 2.5.0 - Infrastructure Reference Import Profiles

- Added CSV source profiles for NetBox sites/devices, Unraid containers, Portainer containers, Nginx Proxy Manager hosts, Authentik applications and Uptime Kuma monitors.
- Imported infrastructure references become workspace-scoped sites, assets or service records using the same preview/apply validation pipeline.
- Extended unit tests and integration browser QA to cover self-host reference imports and search visibility.
- Kept profiles documentation-oriented only: no container control, proxy mutation, identity lifecycle management, monitoring polling, API credentials or sync.

## 2.4.0 - CSV Source Import Profiles

- Added source profile mappings for Snipe-IT asset CSV exports, Microsoft Entra user CSV exports and Microsoft Intune device CSV exports.
- Source profiles automatically select the correct InfraBinder object type and normalize common external headers into workspace-scoped draft records.
- Added tests for Snipe-IT, Entra and Intune CSV mappings plus browser QA coverage for Snipe-IT profile import/search.
- Kept profiles manual and file-based: no API credentials, OAuth, background sync, device commands or destructive external actions.

## 2.3.0 - CSV Import Preview Workflow

- Added a local CSV import preview/apply workflow for sites, assets, users, services and vendors from Settings / Import-Export.
- Added validation, duplicate skipping, active-workspace scoping, no-secrets guardrails and local audit events for CSV imports.
- Extended integration browser QA to export CSV packs, import a validated CSV asset, verify search visibility, re-export imported data and confirm Nova isolation.
- Kept CSV integrations manual and file-based: no API credentials, background sync, external discovery or destructive writes.

## 2.2.0 - CSV Integration Pack Foundation

- Added no-customer-data CSV template ZIP export for safe import-first integration preparation.
- Added workspace-scoped CSV export ZIP for assets, users, sites, services, vendors and network objects.
- Added CSV pack tests and `npm run qa:integrations`, now included in `npm run qa:all`.
- Kept integrations file-based and read-only/export-oriented: no API connectors, credentials, sync, discovery or destructive external actions.

## 2.1.0 - Local Deterministic Assistant Shell

- Added a Local Assistant view with deterministic workspace summaries, context preview, redaction report and copyable drafts.
- Added assistant helper tests for local redaction, workspace-scoped context, no attachment blob leakage and no automatic data mutation.
- Added `npm run qa:assistant` and included it in `npm run qa:all`.
- Kept the assistant provider-free: no backend, API keys, AI provider client, automatic mutation, attachment upload or external calls.

## 2.0.0 - Local v2.0 Stable Release

- Promoted InfraBinder Local to v2.0 after broad roadmap hardening across local data safety, documentation workflows, search, capture, review lifecycle, vendors, network documentation, templates, reporting, PWA shell, mobile Field Mode and product UX consistency.
- Added Local v2.0 release notes and a Local v1 to v2 upgrade guide for self-hosted/browser-local deployments.
- Added design-only integration strategy notes for read-only/import-first connectors such as Snipe-IT, NetBox, Entra/Intune, Unraid/Portainer and CSV packs.
- Added `npm run qa:v2` as an explicit Local v2 release-regression alias over the stable RC browser QA flow.
- Kept Local v2.0 frontend-only and local-first: no backend, authentication, external API integration, AI automation, monitoring, ticketing or password-manager behavior was added.

## 1.17.0 - Product UX Completion Pass

- Improved relation selectors with inline filtering, selected/available counts and clearer no-match feedback.
- Made mobile More behave as a true navigation drawer entry while preserving the compact bottom navigation.
- Added stable mobile/desktop navigation test selectors for future browser QA.
- Added Field Mode and workspace search to dashboard quick actions for faster daily workflows.
- Made the shared empty-state component support optional titles/actions without changing existing compact usage.
- Hardened product ergonomics without adding new product modules, backend behavior or data model migrations.

## 1.16.2 - Mobile Field Mode & Camera Attachments

- Added a mobile-oriented Field Mode for scoped asset/procedure lookup, quick field capture, compact Markdown copy and evidence entry.
- Added camera-first file inputs for field captures and object attachment sections using browser-local storage only.
- Added stable navigation test selectors and a dedicated `npm run qa:field` browser regression flow.
- Added field-mode helper tests for workspace-scoped lookup, open capture counts and compact document options.
- Kept the feature local-first: no sync, geolocation, OCR, upload service, ticketing or monitoring behavior.

## 1.16.0 - PWA Offline Shell

- Added a local-first web manifest, maskable SVG app icon and install metadata for browser/PWA install prompts.
- Added a conservative same-origin service worker that caches the app shell and offline fallback without push, background sync or external requests.
- Added an offline fallback page that explains browser-local data and backup expectations without implying cloud sync or server storage.
- Added a small in-app PWA status surface for install prompts, offline shell readiness and update availability.
- Extended static tests and product browser QA to verify manifest, service worker and offline shell assets.

## 1.15.0 - Self-host Security & Release Hardening

- Added conservative Nginx security headers for the static Unraid container, including `nosniff`, referrer policy, permissions policy, frame protection and CSP.
- Added `npm run check:selfhost` to verify self-host hardening files, headers and CI expectations.
- Added `npm run release:artifact` to create a git-archive release tarball plus SHA-256 checksum.
- Added a GitHub Actions verification workflow that installs dependencies, starts the browser-QA dev server, runs `verify`, secrets scan, architecture check, self-host check and release artifact generation.
- Documented security headers, release artifacts and CI/self-host checks in README and Unraid runbooks.

## 1.14.0 - Reporting & Insights

- Added workspace-scoped reporting helpers for workspace health, asset lifecycle, security/exposure documentation and audit activity.
- Added downloadable Markdown reports from Settings / Reporting & Insights.
- Added a dashboard Workspace Health Report rollup with section scores and quick access to reports.
- Added report coverage for documentation completeness, review health, backup health, renewals, network gaps, capture backlog, integrity findings and attachment evidence.
- Kept exposure reporting documentation-only: no network probing, monitoring, external discovery or API integrations.
- Extended product browser QA to verify the health report dashboard entry and Markdown report download flow.

## 1.13.0 - Command Palette Deep Links

- Added object focus handling so command palette search results open the owning module and select or highlight the target object.
- Added scoped deep links for assets, users, sites, locations, services, procedures, known issues, vendors, licenses, contracts, network objects and racks.
- Added local recent command history for the command palette without changing the data model.
- Added object-focus helper tests and expanded product browser QA for asset, vendor, network and recent-command palette flows.
- Hardened product/vendor browser QA waits around durable UI state instead of short-lived status toasts.

## 1.12.0 - Command Palette

- Added a global Ctrl/Cmd+K command palette for quick navigation, workspace switching, object lookup and workspace-scoped saved views.
- Added quick-create commands for capture notes, assets, procedures, known issues, network objects and vendors using existing local editor flows.
- Kept command object lookup scoped to the active workspace by reusing the existing workspace search helper.
- Added a header search trigger and product browser QA coverage for command palette object open, settings navigation and workspace switching.

## 1.11.3 - Capture Evidence Polish

- Added optional evidence upload and category selection to Quick Capture.
- Added drag-and-drop support to object attachment sections.
- Added image previews for locally available image evidence.
- Added visible missing-blob warnings when attachment metadata exists without local file data.
- Extended product browser QA to cover quick-capture evidence upload and preview.

## 1.11.2 - Capture Multi-output Conversion

- Expanded Capture Inbox conversion targets beyond known issues, procedures and object notes.
- Added capture actions for vendor notes, network notes and saved document drafts.
- Added document-linked evidence support so capture attachments can move to a generated document draft.
- Hardened capture linked-object sanitizing for vendors, licenses and contracts.
- Extended product browser QA to exercise multi-output capture conversion.

## 1.11.1 - Capture Bulk Processing

- Added workspace-scoped bulk actions to Capture Inbox for selected capture notes.
- Added bulk dismiss, bulk tag, bulk service/location linking, bulk review-reminder marking and bulk process-as-notes.
- Added helper-level skip reporting so cross-workspace, archived or unprocessable captures are not silently changed.
- Extended product browser QA to exercise Capture Triage Board bulk processing.
- Kept capture processing local-first with no backend, AI, ticketing or external workflow integration.

## 1.11.0 - Capture Triage Board

- Expanded Capture Inbox statuses to `inbox`, `triaged`, `ready_to_convert`, `waiting`, `processed` and `dismissed`.
- Added a workspace-scoped Capture Triage Board with active-work counters and per-column previews.
- Added capture status actions for Needs linking, Ready to convert and Waiting while preserving existing conversion and dismiss flows.
- Updated dashboard/reporting logic so active capture work includes triaged, waiting and ready-to-convert notes.
- Extended product browser QA and capture helper tests for the triage workflow.

## 1.10.4 - Contract Document Workflow

- Added contract document status summaries for linked local contract evidence.
- Added missing-information signals for contracts without linked documents, including expiring contracts without evidence attached.
- Added attachment status to renewal report Markdown and full workspace renewal pack output.
- Added contract document status and file references to contract ZIP Markdown.
- Extended vendor browser QA and domain tests for renewal/document evidence coverage.

## 1.10.3 - Route-level Bundle Splitting

- Resolved the current Vite chunk-size warning by lazy-loading heavier feature views from the app view router.
- Kept initial workspaces, dashboard, search, assets and quick capture paths immediately available.
- Left shared action builders, storage and data model behavior unchanged.
- Verified the production build now emits a main app chunk below the Vite warning threshold without build warnings.

## 1.10.2 - Support Contacts

- Added documentation-only support contact and escalation metadata for vendors, contracts and services.
- Added service escalation matrix fields, vendor support contact fields and contract escalation contact fields to production forms.
- Added support contact metadata to detail views, scoped search, generated Markdown and ZIP documentation packs.
- Added a support contact report document type for workspace-scoped escalation handovers.
- Extended form and documentation pack tests to verify contact metadata normalization, guardrails and workspace-scoped output.

## 1.10.1 - Cost Metadata

- Added documentation-only cost metadata to vendors, licenses and contracts: estimate, currency, billing cycle, cost center and budget owner.
- Added cost metadata fields to vendor/license/contract forms with existing no-secrets guardrails and simple cost validation.
- Added cost metadata to detail cards, search, document summaries, ZIP pack Markdown and workspace JSON export.
- Added fictitious sample cost metadata for ACME commercial records.
- Extended vendor browser QA and form tests to validate cost metadata persistence.

## 1.10.0 - Renewal Calendar

- Added a workspace-scoped renewal calendar with expired, next 30, next 60, next 90 and unscheduled filters.
- Added Markdown and CSV renewal calendar exports from the Vendors & Renewals module.
- Added day-count, month and source-date metadata to renewal helper output.
- Improved dashboard renewal attention with calendar-window counts and unscheduled renewal signals.
- Extended full workspace renewal pack output and vendor browser QA for renewal calendar exports.

## 1.9.3 - Procedure Review Policies

- Added category-derived procedure review policies for critical operations, maintenance, network runbooks, support runbooks and standard procedures.
- Added a workspace dashboard Procedure review queue showing queued procedures, policy intervals and due state.
- Added policy-aware procedure review helpers and tests for workspace scoping, effective due dates and archived exclusions.
- Added `28_procedure_review_policies.md` to full workspace documentation packs.
- Extended product browser QA to validate the dashboard procedure review queue.

## 1.9.2 - Command Library

- Added workspace-scoped command snippets for procedures and services with platform, risk level, description, relations and tags.
- Added copy-only Command Library UI in the Procedures area with high-risk warnings, Markdown download and app-owned archive confirmation.
- Added command snippet validation, duplicate warnings, relation sanitizing and no-secrets guardrails.
- Added command snippets to scoped search, archive restore flows, import/export, data safety counts and data integrity checks.
- Added `27_command_library.md` to full workspace documentation packs.
- Extended product browser QA to validate creating, copying/downloading, searching and isolating command snippets.

## 1.9.1 - Procedure Execution Mode

- Added local procedure run records for starting, completing, cancelling and exporting procedure runs without adding ticketing or remote execution.
- Added a procedure execution panel with step status tracking, step notes, verification notes and recent run history.
- Added Markdown procedure run report downloads with workspace, scope, status, step summary and verification metadata.
- Added workspace-scoped procedure run persistence, import/export handling, repository normalization and documentation pack coverage.
- Added `26_procedure_runs.md` to full workspace documentation packs.
- Extended product browser QA to validate starting and completing a structured procedure run.

## 1.9.0 - Structured Procedure Steps

- Added structured procedure step metadata with typed instruction, check, decision, warning, command, verification, rollback, escalation and note steps.
- Added a production-style structured step editor with type selection, notes, add/remove and reorder controls.
- Kept legacy plain procedure steps compatible by normalizing them into instruction steps and syncing plain step text for search/import/export compatibility.
- Updated procedure detail pages, generated Markdown documents and documentation packs to show step type labels and step notes.
- Extended procedure validation and no-secrets guardrails to cover structured step text and notes.
- Extended product browser QA to create a structured procedure and verify the generated procedure Markdown preview.

## 1.8.5 - Network CSV Import

- Added workspace-scoped CSV import helpers for VLANs, subnets, IP records, switch ports, patch panel ports, access points and SSIDs.
- Added dry-run preview with importable/skipped/error/warning counts before records are saved locally.
- Added duplicate/conflict warnings for existing VLAN IDs, IP records, switch ports and related network data.
- Added relation matching for active-workspace assets, locations, services, vendors, contracts, subnets, switches and patch panels.
- Added a Network module CSV import panel with paste/file input and explicit "Import validated rows" action.
- Added audit/status feedback for completed network CSV imports.
- Extended network tests and browser QA to validate CSV preview, import, documentation/ZIP output and Nova isolation.

## 1.8.4 - Rack Documentation View

- Added workspace-scoped rack and rack-unit data for simple physical rack documentation without full DCIM scope.
- Added ACME sample rack data for `Rack WH-01`, including `SW-MAG-01` on `U24`.
- Added a Network module `Racks` tab with a visual U-position list, rack/unit editing actions and rack evidence attachments.
- Added rack position warnings for rack-mounted assets without a documented unit position.
- Added rack search, asset rack-position context, site/location rack relations and rack metadata in JSON export.
- Added rack layout Markdown to network overview documents and `17_switches_ports.md`.
- Extended network browser QA to validate Rack Layout, ZIP output, workspace JSON rack data and Nova isolation.

## 1.8.3 - Patch Panel Mapping

- Added workspace-scoped patch panel mapping derived from documented patch ports, switch ports, locations and assets.
- Added ACME sample patch panel data for the physical path from `SW-MAG-01` port `24` to `PP-WH-01` port `PP-24` and `AP-MAG-02`.
- Added a Network module `Patch Panels` tab with desktop table and mobile cards.
- Added patch panel mapping and missing patch-label/link warnings to network overview documents and `17_switches_ports.md`.
- Extended network browser QA to validate Patch Panel Mapping, ZIP output and switch-port CSV patch panel context.

## 1.8.2 - Switch Port Matrix

- Added a workspace-scoped switch port matrix derived from documented switch port records.
- Added natural port sorting for labels such as `Gi1/0/1`, `Gi1/0/2`, `Gi1/0/10` and numeric ports.
- Added CSV export for the switch port matrix.
- Added switch port matrix Markdown to network overview documents and `17_switches_ports.md`.
- Extended network browser QA to validate the matrix tab and CSV export.

## 1.8.1 - Subnet and VLAN Usage Reporting

- Added subnet capacity and IP usage reporting for documented subnets.
- Added duplicate VLAN ID, VLAN-without-subnet and outside-subnet IP gap detection to network missing information.
- Added `21_subnet_vlan_usage.md` to full workspace documentation packs and network overview Markdown output.
- Updated browser QA expectations for the expanded network pack manifest.

## 1.8.0 - IP Address Registry

- Added workspace-scoped IP address registry records for used, reserved, available, unknown and conflicting addresses.
- Added production editor support with IPv4 validation, duplicate IP warnings, scoped subnet/asset/network/service relations and no-secrets guardrails.
- Added Network module IP Registry tab with review lifecycle, activity context, search, JSON import/export and documentation pack coverage.
- Added IP registry output to network Markdown documents and full workspace ZIP packs.
- Extended network browser QA for IP record create/edit/search/export/archive and Nova isolation.

## 1.7.5 - Documentation Center v2 Completion

- Added saved document lifecycle states for generated, reviewed, approved, draft and stale source data.
- Added Documentation Center review/approval actions, status filters and printable document view.
- Added safe custom Markdown document templates with placeholder validation and no script/HTML execution.
- Added static workspace documentation site ZIP export with HTML snapshots and a search index.
- Extended document browser QA for lifecycle, regeneration, custom templates and static-site export.

## 1.7.1 - Saved Document Regeneration

- Added Documentation Center regeneration for saved documents.
- Shows a preview and compact change summary before saving regenerated content as the next immutable document version.
- Keeps regeneration workspace-scoped and based on current local source data.
- Extended Documentation Center browser QA to cover regeneration preview and save.

## 1.4.0 - Backup Health Center

- Added a Settings Data Safety section with backup health, storage health, export/import status and local object counts.
- Added a downloadable Markdown Data Safety Report.
- Added a dashboard backup reminder when local browser data has no recent all-data export.
- Kept the feature local-first with no backend, account model or server-side backup claim.

## 1.4.1 - Encrypted Backup Export/Import

- Added browser-local encrypted all-data backup export using Web Crypto PBKDF2 and AES-GCM.
- Added encrypted backup decrypt-and-preview import flow in Settings.
- Added tests for encrypted roundtrip, wrong passphrase, corrupted payload and ciphertext privacy.
- Kept import confirmation, conflict detection and no-secrets guardrails in the existing import flow.

## 1.4.2 - Import Rollback Snapshots

- Added local pre-import snapshots before merge, replace and single-workspace imports.
- Added a Settings snapshot center with restore and delete actions behind app-owned confirmations.
- Limited retained snapshots to the three newest entries to reduce browser storage growth.
- Added tests for snapshot creation, retention, restore and deletion.

## 1.4.3 - Data Integrity Report

- Added a read-only local data integrity scanner in Settings.
- Detects broken relations, cross-workspace relations, orphaned attachments, missing attachment blobs, duplicate IDs, duplicate workspace names, missing required fields, customer-data-like templates and saved documents with missing source objects.
- Added Markdown integrity report export.
- Added scanner tests for relation, attachment, template and document integrity issues.

## 1.2.1 - Release Hygiene & Architecture Prep

- Set package metadata to the current local release version.
- Removed remaining demo/product-tour language from active product-facing copy where it could confuse daily use.
- Archived historical RC notes under `docs/archive/`.
- Removed unused legacy UI files that were no longer imported by the app.
- Added security policy and architecture refactor plan.
- Kept product behavior unchanged.

## 1.2.0 - Import/Merge Workflow

- Added import preview with data version, object counts, no-secrets status, warnings and conflict summary.
- Added import modes for merge, single-workspace import, replace and cancel.
- Added conflict detection for workspace identity, object IDs, duplicate object names/identifiers, network metadata, tags and templates.
- Added import result reporting and browser QA coverage.

## 1.1.1 - Unraid Deployment Hardening

- Documented Unraid deployment, rollback and operations workflows.
- Added stable Docker network configuration for `infrabinder-local-net`.
- Added read-only Unraid deployment check script.

## 1.1.0 - Safe Performance & Bundle Optimization

- Split React/vendor code into stable chunks.
- Moved ZIP compression behind dynamic import for documentation pack generation.
- Resolved the Vite chunk-size warning without changing product behavior.

## 1.0.0 - Local Stable

- Released InfraBinder Local v1.0 as a local-first IT Documentation Hub.
- Included workspaces, assets, users, sites/locations, services, procedures, known issues, capture inbox, lifecycle, audit/activity, attachments, vendors/licenses/contracts, network documentation, templates, documentation center, tags/saved views, Markdown/ZIP exports and JSON import/export.
- Established `npm run verify`, `qa:all` and `scan:secrets` as release gates.
