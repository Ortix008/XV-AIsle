# Pull deploy

The store image is built in GitHub Actions, not on the droplet. A pull request builds the Dockerfile and does not push. That job is the pull request's "image built in CI" check. A push to `main` pushes `ghcr.io/ortix008/xv-aisle-store:<full sha>` and `:main`.

The image workflow also accepts a `workflow_dispatch` input named `sha`. The job is named "build a sha". It checks out that commit and builds that commit's Dockerfile, then pushes only `ghcr.io/ortix008/xv-aisle-store:<sha>`. It does not move the `:main` tag, and it does not scan the image. A pre-#48 Dockerfile does not strip the Next keys. That dispatch returned 403 when it was tried, and it must not be used for old SHAs. Never publish a pre-#48 sha, including `9165ed063b8b7b0ff412b1353d6d397bf442baf2`. That commit is not in GHCR.

The GHCR package is private by default. The repository is public. XO can either make that package public once, or give the droplet a read-only token. This repository does not do either, and a deploy does not change the package visibility.

`DEPLOYED_COMMIT` is the git sha for the image. The image build sets it three ways: the OCI label `org.opencontainers.image.revision`, the `DEPLOYED_COMMIT` environment variable, and the file `/app/DEPLOYED_COMMIT`. If the app reads `DEPLOYED_COMMIT`, it uses the environment variable when that is set, and the file when the variable is empty.

## Runtime keys

The published image does not carry the Next preview or server-action keys. The build writes the placeholder `placeholder` into `.next/prerender-manifest.json` and `.next/server/server-reference-manifest.json`. At container start, `scripts/docker-entrypoint.mjs` rewrites these fields from the environment:

- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` fills `encryptionKey`
- `__NEXT_PREVIEW_MODE_ID` fills `previewModeId`
- `__NEXT_PREVIEW_MODE_SIGNING_KEY` fills `previewModeSigningKey`
- `__NEXT_PREVIEW_MODE_ENCRYPTION_KEY` fills `previewModeEncryptionKey`

Leave them empty to generate an ephemeral key for that start. Production values are set on the droplet later. The script does not print them. `.env.example` lists the names with empty values.

## Deploy a sha

On the droplet, from this checkout:

```sh
scripts/deploy-pull.sh <full sha>
```

Before it switches the store, it records the running revision in `/root/xvaisle/.deploy-state` as `current=` and `previous=`. It then runs `IMAGE_TAG=<sha> docker compose -p xvaisle pull store`, then `up -d`.

The health check retries for about 90 seconds (2, 4, 8, 16, 30, then 30 seconds). Each try requires `https://xvaisle.com` to return 200 and the running image's `org.opencontainers.image.revision` label to equal the target sha. If that never happens, the script rolls back to the previous sha, checks health again, and exits nonzero. The script does not print `.env`.

`docker-compose.yml` keeps `build: .` for the store service. If the registry image cannot be pulled, the old path is still `docker compose build` and `docker compose up -d` on the droplet. Building there can run out of memory on the 1GB machine. Stop the store before that build if you have to use it.

## Disk and old store images

The host disk is small. Each deploy pulls a new store image and can leave the previous images behind. After a normal deploy has passed the health check and written state, `scripts/deploy-pull.sh` runs `scripts/prune-store-images.sh --apply`. Cleanup never changes the deploy result. A rollback, a failed deploy, and an automatic rollback do not run cleanup.

The pruner is dry-run by default:

```sh
sh scripts/prune-store-images.sh
sh scripts/prune-store-images.sh --apply
```

It keeps the live image, the immediately previous live image, and one more rollback image. It removes only unused images whose every tag is `ghcr.io/ortix008/xv-aisle-store:<40-hex sha>`, whose revision label matches that sha, and whose digest is confirmed on GHCR at run time. Images tagged `rollback-*`, `:main`, `xvaisle-*`, `xv-new-store`, `xvaisle`, untagged images, `caddy`, `alpine`, `keinos/sqlite3`, and every other name are left alone. Removal is one `docker image rm` of the validated `repo:sha` tag, without force. Volumes, backups, and the Caddy image stay.

If `previous=` equals `current=`, the state file is missing, or the live or previous image cannot be identified, the pruner removes nothing.

A normal deploy stops before any pull or state write when available space is under 2 GiB (2 × 1024^3 bytes). The message says to review with `sh scripts/prune-store-images.sh`, run `--apply` by hand if the list looks right, then retry the deploy. Cleanup is not run before a deploy. Rollbacks skip this guard. If available space cannot be measured, the deploy continues and logs a warning.

After the health check passes, the deploy prints one line such as `disk: 69% used` or `disk: 85% used - LOW DISK (above 80%)`. The same line can be printed at any time with `sh scripts/disk-status.sh`. The line is informational. It does not change the health check, the deploy exit code, or container restart. The only health check is inside the deploy script. Nothing alerts between deploys. Disk figures are not added to any public page or HTTP response.

The host deploy directory is not a git checkout. A deploy only pulls an image. Merging a change does not update host scripts. After approval, copy the updated `deploy-pull.sh` and the new scripts onto the host by hand.

## Roll back

Every deploy takes a SQLite backup before it switches the store. Copy `/data/xvaisle.sqlite` out of the `xvaisle_xvaisle-data` volume to `/root/db-backup-<YYYYMMDD-HHMM>.sqlite`, then run `PRAGMA integrity_check` on that file and keep it only if the check says ok.

```sh
scripts/rollback-pull.sh
scripts/rollback-pull.sh <full sha>
```

With no argument, this reads `previous=` from `/root/xvaisle/.deploy-state`. With an argument, it pulls that sha instead. It uses the same health checks. A failed rollback does not start another rollback.

If a deploy fails its health checks, the script rolls back and then writes the state file again. `current=` is the good sha it returned to. `previous=` is the last known good from before that deploy, not the sha that just failed.

Rollback order:

1. Roll the image back with `scripts/rollback-pull.sh`, or with the local tag command below.
2. Only if that release changed or corrupted data: stop the store, restore the matching pre-deploy backup into the volume, then start the store. Restoring the database drops any orders written after that backup, so check for those orders first.
3. Verify that the homepage returns 200, the running image revision label is the restored sha, and Stripe is still in test mode. Check the key prefix only. Do not print the key.

## First deploy, back to 9165ed0

`9165ed063b8b7b0ff412b1353d6d397bf442baf2` is not in GHCR. Do not publish it. The rollback for that image is a local tag already on the droplet, `ghcr.io/ortix008/xv-aisle-store:rollback-9165ed0` (also tagged `xvaisle-rollback:9165ed0`):

```sh
cd /root/xvaisle && IMAGE_TAG=rollback-9165ed0 docker compose -p xvaisle up -d store
```
