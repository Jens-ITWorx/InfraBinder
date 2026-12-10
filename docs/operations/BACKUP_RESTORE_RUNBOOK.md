# Gateway backup and restore runbook

Applies to InfraBinder 2.16.0 and later. Last reviewed: 2026-12-03. Owner: InfraBinder operations.

## Backup

1. Ensure `/data` has sufficient free space.
2. Run `docker exec -w /app/server InfraBinder node --import tsx src/cli.ts backup /data/backups/infrabinder-YYYYMMDD-HHMM.sqlite`.
3. Run `docker exec -w /app/server InfraBinder node --import tsx src/cli.ts verify /data/backups/infrabinder-YYYYMMDD-HHMM.sqlite`.
4. Copy the verified file to encrypted, access-controlled storage.
5. Separately export all browser workspace data from Settings → Backup & safety.

The backup command uses SQLite's online backup mechanism and refuses to overwrite an existing destination.

The InfraBinder production executor stops the gateway before writing a verified snapshot to `independent-release/attempts/<attempt>/before.sqlite` in the protected host directory. The transaction records its SHA-256, schema and the exact previous image ID. Copy snapshots needed for recovery to separate storage. Use the [production rollback procedure](UNRAID_ROLLBACK.md) to restore the matching image and snapshot together.

The Compose `predeploy-backup` service supports other self-hosted installations and writes verified snapshots to `/data/backups`. The production executor manages its own snapshots and starts only the gateway service.

## Restore drill

1. Stop the application gateway.
2. Preserve the current `/data` volume.
3. Start a clean temporary environment with an empty data directory.
4. Run `npm --prefix server run storage:restore -- <verified-backup>`.
5. Start the gateway and confirm `/api/ready` reports `ready`, driver `sqlite` and the expected schema version.
6. Test account profile, session issuance, key metadata and security history. Full API-key secrets are intentionally unrecoverable.
7. Import a browser workspace backup separately and run the data-integrity report.

Manual restore creates `infrabinder.sqlite.before-restore` when replacing an existing database and removes stale `-wal`/`-shm` sidecars before copying the verified backup. The transactional deployment rollback verifies the protected source against its creation-time digest, checksum-verifies a temporary copy, removes stale sidecars and atomically replaces the database before the old container starts. Keep recovery copies until validation succeeds. The 2026-07-29 production drill restored `/data/backups/production-validation-ba51f37.sqlite`; a post-backup marker disappeared, schema 3 passed and the service returned healthy.

## Failure handling

Do not repeatedly restart after an integrity failure. Preserve the failed database and WAL files, restore the last verified backup to a clean directory, then investigate with sanitized copies. Never replace corruption with an empty database.
