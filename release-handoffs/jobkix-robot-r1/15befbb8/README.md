# JobKix Supply Robot R1 — Dell/Coolify installation

This package installs the qualified Marketplace release plus one private Scrapling worker. Existing JobKix data and the legacy source workspace remain available. The crawler pool remains paused; installation does not collect or publish offers.

## Where to execute

Use the **Linux Coolify server host terminal**, whose hostname is `angelcare-coolify`. It must have access to the host Docker daemon. Do not use a Marketplace application-container terminal or Windows PowerShell.

The included `JOBKIX_R1_COOLIFY_COMMAND.txt` contains the complete pasteable command. Open it, copy its complete contents, and paste once into that terminal. It embeds the verified package, checks its hash, extracts it into a private temporary directory, and runs `install.py --check` followed by `install.py --run`. No GitHub login or repository clone is needed for this route.

If you have already uploaded and extracted this ZIP on the Coolify host, run from its extracted directory:

```bash
python3 install.py --check
sudo python3 install.py --run
```

Required commands: `python3`, `docker`, `psql`, `pg_dump`, `pg_restore`. The installed PostgreSQL client must support the database's server version. If the installer reports a missing PostgreSQL client, install it through the server's normal package management before retrying. Do not install another database server.

The installation requests only local terminal inputs:

1. **Trusted Coolify URL.** Default `http://127.0.0.1:8000`. A remote Coolify URL must use HTTPS. The installer refuses redirects.
2. **Coolify API token**, entered invisibly. Use a token from Coolify Keys & Tokens with read, sensitive-read, write and deploy access to the existing Marketplace project/server and permission to create its worker service. Older Coolify versions may expose these as full-access rather than separate abilities.
3. **Direct PostgreSQL administrator connection URL**, entered invisibly. It must connect to the database actually used by `https://angelcare-supabase.duckdns.org`, as `postgres` or `supabase_admin`. Use the direct database connection, not a transaction pooler. Password characters in the URL must be URL encoded. Do not paste this URL or either token into chat.

Example URL structure only:

```text
postgresql://postgres:URL_ENCODED_PASSWORD@YOUR_DATABASE_HOST:5432/postgres?sslmode=prefer
```

The database can live on a separate Dell/WSL host. The installer does not assume that Supabase shares Coolify's Docker daemon.

## What the command checks and changes

- Validates the embedded release hashes and requires the known Coolify hostname.
- Discovers exactly one running Marketplace image by its registry repository, checks its OCI source revision, and resolves its matching Coolify application, project, environment, server, destination and private network.
- Refuses to replace an unknown or newer parallel production revision. The running source revision must be one of the repository ancestors recorded in `release.json` (the reviewed baseline is `363db9ea797f1b72b93ec5670a517071ab297fd1`), or this release itself. A known older revision such as `5cabef776ff5e822bd43813ef8f34e3ce4fd8ac5` is supported because its source is included. There is no force flag.
- Stops on pending, different Marketplace image configuration, existing robot service/network alias, ambiguous application identity or unsupported Coolify API responses.
- Requires at least 8 GiB free on Docker's storage filesystem before pulling images, plus sufficient separate space for the database backup. It does not prune images, volumes or backups.
- Pulls the two exact release digests and verifies their OCI source identities. Coolify's Marketplace image is configured with the complete source-SHA tag, whose local image must match the verified registry digest. The worker compose file pins its digest directly. Running image IDs must match those verified images before acceptance.
- Saves private Docker/Coolify configuration backups, retains the existing worker key, and generates one new profile-encryption key. It updates only two Marketplace runtime variables and verifies preservation of the other environment entries.
- Compares the JobKix taxonomy and a small sample of real account UUIDs from the running application's configured Supabase/Auth connection with the direct SQL connection. A different or empty identity sample is rejected before DDL. No account email or password is printed.
- Creates a full custom-format database dump, reads its archive index and records its SHA-256. This proves that the backup archive is readable; this command does **not** perform a restore rehearsal.
- Applies canonical JobKix migrations 034–037 in one transaction and notifies PostgREST to reload its schema cache. Existing Supply R4 is a required prerequisite. Checks that global robot collection is paused.
- Creates one native Coolify service in the same project/environment/server/destination, with no public domain or host port. It uses a persistent data volume and a read-only root filesystem.
- Updates the existing Marketplace image through Coolify's API, waits for the exact deployment, starts the worker, then probes readiness **from inside the new Marketplace container**. Readiness requires a real browser launch and matching backend/worker contracts.
- Checks both running image IDs, the persisted private keys, the writable persistent data volume, absence of public worker port bindings, and the paused collection gate.

## Expected final output

```text
INSTALLATION_ACCEPTANCE=PASS
COLLECTION=PAUSED
COLLECTION_ATTEMPTS=0
PUBLICATIONS=0
ADMIN=https://my.angelcarehub.com/angelcare-marketplace/admin/jobkix/strategic-supply/robots
```

Installation acceptance establishes the infrastructure. Live collection and publication acceptance additionally require the administrator to verify an actual source/recipe, run a mission, review one offer, approve its exact revision and confirm its public JobKix page.

The admin workspace supports saved recipes, live teaching and atomic whole-recipe CSV import. Download the template, example, field dictionary and author instructions from **Recipes → Import recipe**. Register the source's domains and application hosts, configure/verify its recipe, inspect Controls, and deliberately resume the pool. Start with one operator-owned mission and observe its collection/evidence before scaling schedules and concurrency.

## If a step stops

The installer prints a `STOP=` code, exits nonzero and does not automatically retry write requests. The first output gives a private backup directory under `/data/angelcare/jobkix-robot-r1/`. It contains the exact pre-install application/environment configuration, readable database archive, private keys, created service/deployment identifiers and step logs. Keep it private; provide only the non-secret terminal output for diagnosis.

If Coolify changes fail after SQL succeeds, the additive schema remains installed and collection stays paused. Do not drop the schema or restore the entire database as an automatic rollback. Do not repeat service creation after an uncertain API response: inspect the saved service/deployment identifier or the named service in Coolify first.

For operational rollback, keep collection paused, stop the new `jobkix-supply-robot-r1` service in Coolify, and restore only Marketplace's previous registry repository/tag from `before-coolify-application.json`. Retain the worker volume and its matching profile key. Do not overwrite unrelated Coolify settings with the full backup JSON. A database restore is a separate recovery operation and requires assessment of writes made after the backup.

The installer has been checked locally with failure-boundary tests and a simulated Coolify HTTP installation. It has not been executed against your Dell host here. Exact source CI, container qualification and registry digests are recorded in `release.json`.

## Source and review

- Pull request: https://github.com/ANGELCARE-MOROCCO/ANGELCARE-OPS-OS-V.1/pull/32
- Release branch: `feat/jobkix-supply-robot-r1`
- Full source revision: `15befbb8340c6145c8ba863a5a23272ae6c473f9`
- Existing Supply workspace: `/angelcare-marketplace/admin/jobkix/strategic-supply/overview`

This package does not merge another feature branch, deploy OPS OS, touch email services, reboot Dell or modify Windows S: storage.
