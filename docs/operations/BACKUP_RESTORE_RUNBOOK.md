# Gateway backup and restore runbook

Applies to InfraBinder 2.16.0 and later. Last reviewed: 2026-12-24. Owner: InfraBinder operations.

The gateway database is `infrabinder.sqlite` in the state directory. In the InfraBinder image that directory is `/data`, on the volume `infrabinder-auth-state` unless `AUTH_STATE_VOLUME` says otherwise. The image contains no npm, so its commands call Node on the storage CLI in `/app/server`.

In a source checkout, run the CLI in `server/` and always set `STATE_DIR` to the state directory of the gateway. Without it, and without a `server/.env` that sets it, the CLI uses `server/data`. It prints the database it uses and refuses to work with a location that has no database.

## Backup

A backup is safe while the gateway runs. It is a complete, verified snapshot and never overwrites an existing file.

1. Ensure the state directory has sufficient free space.
2. Create the backup.

   Docker:

   ```sh
   docker exec -w /app/server InfraBinder node --import tsx src/cli.ts backup /data/backups/infrabinder-YYYYMMDD-HHMM.sqlite
   docker exec -w /app/server InfraBinder node --import tsx src/cli.ts verify /data/backups/infrabinder-YYYYMMDD-HHMM.sqlite
   ```

   Without Docker, in `server/`:

   ```sh
   STATE_DIR=/path/to/state node --import tsx src/cli.ts backup /path/to/backups/infrabinder-YYYYMMDD-HHMM.sqlite
   ```

3. Copy the verified file to encrypted, access-controlled storage outside the volume: `docker cp InfraBinder:/data/backups/<file>.sqlite .`
4. Separately export all browser workspace data from Settings → Backup & safety.

## Before a Compose upgrade

Take the snapshot while the old container still runs:

```sh
docker compose build && docker compose run --rm --no-deps predeploy-backup && docker compose up -d
```

A failed snapshot then stops the upgrade and nothing has changed. `docker compose up` runs `predeploy-backup` again, but only as a safety net: at that moment Compose has already removed the previous container. If the snapshot fails then, for example because the disk is full, the new gateway does not start and the old one is gone.

The service writes verified snapshots to `/data/backups` and keeps the 5 newest `predeploy-*.sqlite` files; `PREDEPLOY_BACKUP_KEEP` changes that number and 0 keeps all. It never removes other files in that directory. Give a backup you want to keep longer a different name.

The InfraBinder production executor does not use this service. It stops the gateway before writing a verified snapshot to `independent-release/attempts/<attempt>/before.sqlite` in the protected host directory. The transaction records its SHA-256, schema and the exact previous image ID. Copy snapshots needed for recovery to separate storage. Use the [production rollback procedure](UNRAID_ROLLBACK.md) to restore the matching image and snapshot together.

## Restore

A restore replaces accounts, API keys, sessions, security events and synchronized copies with those from the backup. Changes made after the backup are only in the safety copy. Browser workspaces are not affected.

Docker Compose, in the directory with `docker-compose.yml` and `.env`:

```sh
docker compose stop infrabinder
docker compose run --rm --no-deps -w /app/server infrabinder node --import tsx src/cli.ts restore /data/backups/<file>.sqlite
docker compose start infrabinder
```

Plain Docker:

```sh
docker stop InfraBinder
docker run --rm --network none -w /app/server -v infrabinder-auth-state:/data infrabinder:latest node --import tsx src/cli.ts restore /data/backups/<file>.sqlite
docker start InfraBinder
```

Use the image the container uses; `docker inspect --format '{{.Config.Image}}' InfraBinder` shows its name. Without Docker, stop the gateway and run this in `server/`:

```sh
STATE_DIR=/path/to/state node --import tsx src/cli.ts restore /path/to/backups/<file>.sqlite
```

Then:

1. Read the output. `database` is the file that was replaced and `safetyCopy.path` is where the previous database is now.
2. Confirm that `/api/ready` reports `ready`, driver `sqlite` and the expected schema version. An older backup is upgraded when the gateway starts.
3. Sign in and check the account profile, API-key metadata, security history and synchronized workspaces. Full API-key secrets are intentionally unrecoverable.
4. Keep the safety copy until everything works. Remove it yourself afterwards; InfraBinder never does.

What the command does:

- It verifies the backup and prepares the replacement completely before it touches the current database.
- It keeps the current database as `infrabinder.sqlite.before-restore-<UTC time>`, including changes that were still in the write-ahead log. Every restore uses a new name. If the current database is corrupt, the raw database, `-wal` and `-shm` files are kept under that name instead.
- It stops with an error and changes nothing while a gateway still uses the database.
- It refuses a state directory without a database, because that usually means the wrong directory or volume. Add `--create` to restore onto a new, empty volume.

To undo a restore, run it again with the safety copy as the source.

### Restore drill

Practise on a copy, never on the live volume. Create an empty volume, copy a verified backup into it, restore with `--create`, and start a temporary container on that volume with its own port:

```sh
docker volume create infrabinder-drill
docker run --rm --network none --user 0 -v infrabinder-drill:/data -v "$PWD:/backup:ro" infrabinder:latest sh -c "cp /backup/<file>.sqlite /data/drill.sqlite && chown 10001:10001 /data /data/drill.sqlite"
docker run --rm --network none -w /app/server -v infrabinder-drill:/data infrabinder:latest node --import tsx src/cli.ts restore /data/drill.sqlite --create
```

Import a browser workspace backup separately and run the data-integrity report. Remove the drill container and volume afterwards.

The transactional deployment rollback of the production executor is separate: it verifies the protected source against its creation-time digest, checksum-verifies a temporary copy, removes stale sidecars and atomically replaces the database before the old container starts. The 2026-07-29 production drill restored `/data/backups/production-validation-ba51f37.sqlite`; a post-backup marker disappeared, schema 3 passed and the service returned healthy.

## Access recovery

### Lost local password

Set a new `LOCAL_ADMIN_PASSWORD_HASH`, in single quotes, and recreate the container with `docker compose up -d`. The new hash replaces a password that was changed in the interface, signs out every session of that account and records the security event `password.environment_reset`. Configuring the same hash again changes nothing. [`server/.env.example`](../../server/.env.example) has a command to create a hash.

The gateway compares with the hash it last started with. The first start after an upgrade from an older version only records that hash, so change it once more if you had already changed it before the upgrade.

### Entra account was recreated

The gateway links an address to the Microsoft account that first signed in with it. When that account was deleted and created again, or the address moved to another person, sign-in fails with "This address is linked to a different Microsoft account". After you have confirmed who owns the address, remove the link; the next account that signs in with the address is linked to it:

```sh
docker exec -w /app/server InfraBinder node --import tsx src/cli.ts entra-unbind person@example.com
```

## Failure handling

Do not repeatedly restart after an integrity failure. Preserve the failed database and WAL files, restore the last verified backup to a clean directory, then investigate with sanitized copies. Never replace corruption with an empty database.
