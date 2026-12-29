#!/bin/sh
# Stubbed tests for image cleanup, the 2 GiB guard, and the low-disk line.
set -eu

root=$(CDPATH='' cd -- "$(dirname "$0")/.." && pwd)
fail=0
pass=0

assert() {
  name=$1
  shift
  if "$@"; then
    pass=$((pass + 1))
    echo "ok $name"
  else
    fail=$((fail + 1))
    echo "not ok $name" >&2
  fi
}

assert_eq() {
  name=$1
  got=$2
  want=$3
  if [ "$got" = "$want" ]; then
    pass=$((pass + 1))
    echo "ok $name"
  else
    fail=$((fail + 1))
    echo "not ok $name" >&2
    echo "  got:  $got" >&2
    echo "  want: $want" >&2
  fi
}

LIVE=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
PREV=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
BEFORE=cccccccccccccccccccccccccccccccccccccccc
OLD1=dddddddddddddddddddddddddddddddddddddddd
OLD2=eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee
OLD3=ffffffffffffffffffffffffffffffffffffffff
NEW=1111111111111111111111111111111111111111
REPO=ghcr.io/ortix008/xv-aisle-store

workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT

setup_bins() {
  bindir=$1
  mkdir -p "$bindir"
  cat > "$bindir/docker" <<EOF
#!/bin/sh
exec python3 "$root/scripts/test-disk/fake-docker.py" "\$@"
EOF
  cp "$root/scripts/test-disk/fake-df" "$bindir/df"
  cp "$root/scripts/test-disk/fake-curl" "$bindir/curl"
  chmod +x "$bindir/docker" "$bindir/df" "$bindir/curl"
}

image_json() {
  img_id=$1
  created=$2
  revision=$3
  shift 3
  tags_json=$1
  python3 - "$img_id" "$created" "$revision" "$tags_json" <<'PY'
import json, sys
img_id, created, revision, tags_json = sys.argv[1:5]
tags = json.loads(tags_json)
labels = None
if revision:
    labels = {
        "org.opencontainers.image.revision": revision,
        "org.opencontainers.image.source": "https://github.com/Ortix008/XV-AIsle",
    }
print(json.dumps({
    "Id": img_id,
    "Created": created,
    "RepoTags": tags,
    "RepoDigests": [f"ghcr.io/ortix008/xv-aisle-store@{img_id}"] if tags else [],
    "Config": {"Labels": labels},
}))
PY
}

write_base_images() {
  dir=$1
  python3 - "$dir" "$LIVE" "$PREV" "$BEFORE" "$OLD1" "$OLD2" "$OLD3" "$REPO" <<'PY'
import json, os, sys
dir, live, prev, before, old1, old2, old3, repo = sys.argv[1:9]

def img(sha, created, tags, revision=None):
    img_id = "sha256:" + sha + sha[:24]
    labels = None
    if revision:
        labels = {
            "org.opencontainers.image.revision": revision,
            "org.opencontainers.image.source": "https://github.com/Ortix008/XV-AIsle",
        }
    return img_id, {
        "Created": created,
        "RepoTags": tags,
        "RepoDigests": [f"{repo}@{img_id}"] if tags else [],
        "Config": {"Labels": labels},
    }

images = {}
for sha, created, tags, rev in [
    (live, "2026-12-20T00:00:00Z", [f"{repo}:{live}"], live),
    (prev, "2026-12-19T00:00:00Z", [f"{repo}:{prev}"], prev),
    (before, "2026-12-18T00:00:00Z", [f"{repo}:{before}"], before),
    (old1, "2026-12-10T00:00:00Z", [f"{repo}:{old1}"], old1),
    (old2, "2026-12-09T00:00:00Z", [f"{repo}:{old2}"], old2),
    (old3, "2026-12-08T00:00:00Z", [f"{repo}:{old3}"], old3),
]:
    img_id, row = img(sha, created, tags, rev)
    images[img_id] = row

extras = [
    ("sha256:rollback000000000000000000000000000000000000000000000001", "2026-12-01T00:00:00Z",
     [f"{repo}:rollback-9165ed0", "xvaisle-rollback:9165ed0", "xvaisle-store:latest"], None),
    ("sha256:main0000000000000000000000000000000000000000000000000002", "2026-12-02T00:00:00Z",
     [f"{repo}:main"], None),
    ("sha256:legacy00000000000000000000000000000000000000000000000003", "2026-11-01T00:00:00Z",
     ["xvaisle-backup:9edc94b-store"], None),
    ("sha256:legacy00000000000000000000000000000000000000000000000004", "2026-11-02T00:00:00Z",
     ["xv-new-store:latest"], None),
    ("sha256:legacy00000000000000000000000000000000000000000000000005", "2026-11-03T00:00:00Z",
     ["xvaisle:latest"], None),
    ("sha256:untagged000000000000000000000000000000000000000000000006", "2026-11-04T00:00:00Z",
     [], None),
    ("sha256:caddy00000000000000000000000000000000000000000000000007", "2026-11-05T00:00:00Z",
     ["caddy:2"], None),
    ("sha256:alpine000000000000000000000000000000000000000000000008", "2026-11-06T00:00:00Z",
     ["alpine:latest"], None),
    ("sha256:sqlite000000000000000000000000000000000000000000000009", "2026-11-07T00:00:00Z",
     ["keinos/sqlite3:latest"], None),
]
for img_id, created, tags, rev in extras:
    labels = None
    if rev:
        labels = {"org.opencontainers.image.revision": rev}
    images[img_id] = {
        "Created": created,
        "RepoTags": tags,
        "RepoDigests": [],
        "Config": {"Labels": labels},
    }

# The extra :main image reused old3 sha in tags; give it its own revision mismatch so it is not CI-only.
# old3 itself stays a sha-only image.

with open(os.path.join(dir, "images.json"), "w", encoding="utf-8") as fh:
    json.dump(images, fh, indent=2)
    fh.write("\n")

live_id = "sha256:" + live + live[:24]
containers = [
    {"id": "store1", "service": "store", "running": True, "Image": live_id},
    {"id": "caddy1", "service": "caddy", "running": True, "Image": "sha256:caddy00000000000000000000000000000000000000000000000007"},
]
with open(os.path.join(dir, "containers.json"), "w", encoding="utf-8") as fh:
    json.dump(containers, fh, indent=2)
    fh.write("\n")
PY
}

write_registry_ok() {
  map=$1
  : > "$map"
  for sha in "$LIVE" "$PREV" "$BEFORE" "$OLD1" "$OLD2" "$OLD3" "$NEW"; do
    digest="sha256:${sha}$(printf '%s' "$sha" | cut -c1-24)"
    printf '%s ok %s\n' "$sha" "$digest" >> "$map"
  done
}

id_for() {
  sha=$1
  printf 'sha256:%s%s\n' "$sha" "$(printf '%s' "$sha" | cut -c1-24)"
}

run_pruner() {
  fixture=$1
  shift
  PATH="$fixture/bin:$PATH" \
  FAKE_DOCKER_DIR="$fixture/docker" \
  FAKE_DOCKER_LOG="$fixture/docker.log" \
  FAKE_REGISTRY="$fixture/registry.map" \
  XV_REGISTRY_CHECK="$root/scripts/test-disk/fake-registry" \
  XV_DEPLOY_STATE="$fixture/state" \
  DOCKER=docker \
  sh "$root/scripts/prune-store-images.sh" "$@"
}

new_fixture() {
  name=$1
  fixture="$workdir/$name"
  mkdir -p "$fixture/bin" "$fixture/docker"
  setup_bins "$fixture/bin"
  write_base_images "$fixture/docker"
  write_registry_ok "$fixture/registry.map"
  printf 'current=%s\nprevious=%s\ndigest=%s@%s\n' "$LIVE" "$PREV" "$REPO" "$(id_for "$LIVE")" > "$fixture/state"
  : > "$fixture/docker.log"
  printf '%s\n' "$fixture"
}

# --- pruner help and dry-run ---
fixture=$(new_fixture dry)
out=$(run_pruner "$fixture")
assert "dry-run removes nothing" test ! -s "$fixture/docker.log" -o -z "$(grep 'image rm' "$fixture/docker.log" || true)"
assert "dry-run lists would-remove" sh -c "printf '%s\n' \"\$1\" | grep -q would-remove" _ "$out"
python3 - "$fixture/docker/images.json" "$OLD1" "$OLD2" "$OLD3" <<'PY'
import json,sys
images=json.load(open(sys.argv[1]))
for sha in sys.argv[2:]:
    img_id="sha256:"+sha+sha[:24]
    assert img_id in images, img_id
PY
assert "dry-run leaves eligible images in place" test $? -eq 0

help_out=$(sh "$root/scripts/prune-store-images.sh" --help)
assert "help mentions dry-run" sh -c "printf '%s\n' \"\$1\" | grep -q Dry-run" _ "$help_out"

# --- apply removes only eligible ---
fixture=$(new_fixture apply)
out=$(run_pruner "$fixture" --apply --before "$BEFORE")
assert "apply logs image rm" grep -q "image rm ${REPO}:${OLD1}" "$fixture/docker.log"
assert "apply does not force" sh -c "! grep -E -- ' -f|--force' \"\$1\"" _ "$fixture/docker.log"
assert "apply never prunes" sh -c "! grep -E 'prune|volume' \"\$1\"" _ "$fixture/docker.log"
python3 - "$fixture/docker/images.json" "$LIVE" "$PREV" "$BEFORE" "$OLD1" "$OLD2" "$OLD3" <<'PY'
import json,sys
images=json.load(open(sys.argv[1]))
live, prev, before, old1, old2, old3 = sys.argv[2:]
def iid(sha): return "sha256:"+sha+sha[:24]
assert iid(live) in images
assert iid(prev) in images
assert iid(before) in images
assert iid(old1) not in images
assert iid(old2) not in images
assert iid(old3) not in images
# protected names remain
for img_id in images:
    tags = images[img_id].get("RepoTags") or []
    joined = " ".join(tags)
    if "rollback-" in joined or ":main" in joined or "caddy:" in joined or "alpine:" in joined or "sqlite3" in joined:
        pass
assert any("rollback-9165ed0" in " ".join(v.get("RepoTags") or []) for v in images.values())
assert any((v.get("RepoTags") or []) == [] or v.get("RepoTags") is None for v in images.values()) or any(not (v.get("RepoTags") or []) for v in images.values())
assert any("caddy:2" in (v.get("RepoTags") or []) for v in images.values())
assert any("alpine:latest" in (v.get("RepoTags") or []) for v in images.values())
assert any("keinos/sqlite3:latest" in (v.get("RepoTags") or []) for v in images.values())
assert any("xvaisle:latest" in (v.get("RepoTags") or []) for v in images.values())
assert any("xv-new-store:latest" in (v.get("RepoTags") or []) for v in images.values())
print("ok")
PY
assert "kept live previous and before; removed only eligible CI images" test $? -eq 0
assert "previous live image kept" sh -c "python3 -c 'import json,sys; images=json.load(open(sys.argv[1])); sha=sys.argv[2]; assert \"sha256:\"+sha+sha[:24] in images' \"\$1\" \"\$2\"" _ "$fixture/docker/images.json" "$PREV"

# --- protected tags never removed even if registry ok ---
assert "rollback-tagged image remains" python3 -c 'import json,sys; images=json.load(open(sys.argv[1])); assert any("rollback-9165ed0" in " ".join(v.get("RepoTags") or []) for v in images.values())' "$fixture/docker/images.json"

# --- registry failures keep the image ---
for mode in fail timeout 404 mismatch; do
  fixture=$(new_fixture "reg-$mode")
  digest=$(id_for "$OLD1")
  # rewrite OLD1 registry row
  awk -v sha="$OLD1" -v mode="$mode" -v digest="$digest" '
    $1==sha { print sha, mode, "sha256:deadbeef"; next }
    { print }
  ' "$fixture/registry.map" > "$fixture/registry.map.tmp"
  mv "$fixture/registry.map.tmp" "$fixture/registry.map"
  run_pruner "$fixture" --apply --before "$BEFORE" >/dev/null
  python3 - "$fixture/docker/images.json" "$OLD1" <<'PY'
import json,sys
images=json.load(open(sys.argv[1]))
sha=sys.argv[2]
assert "sha256:"+sha+sha[:24] in images
PY
  assert "registry $mode keeps the image" test $? -eq 0
done

# --- stopped container keeps image ---
fixture=$(new_fixture stopped)
python3 - "$fixture/docker" "$(id_for "$OLD1")" <<'PY'
import json,sys
from pathlib import Path
root=Path(sys.argv[1])
rows=json.loads((root/"containers.json").read_text())
rows.append({"id":"stopped1","service":"old","running":False,"Image":sys.argv[2]})
(root/"containers.json").write_text(json.dumps(rows, indent=2)+"\n")
PY
run_pruner "$fixture" --apply --before "$BEFORE" >/dev/null
python3 - "$fixture/docker/images.json" "$OLD1" <<'PY'
import json,sys
images=json.load(open(sys.argv[1]))
sha=sys.argv[2]
assert "sha256:"+sha+sha[:24] in images
PY
assert "image used by a stopped container is kept" test $? -eq 0

# --- missing state ---
fixture=$(new_fixture missing-state)
rm -f "$fixture/state"
out=$(run_pruner "$fixture" --apply || true)
assert "missing state prunes nothing" sh -c "printf '%s\n' \"\$1\" | grep -q 'prune nothing'" _ "$out"
assert "missing state issues no rm" sh -c "! grep -q 'image rm' \"\$1\"" _ "$fixture/docker.log"

# --- previous cannot be resolved ---
fixture=$(new_fixture prev-missing)
printf 'current=%s\nprevious=%s\n' "$LIVE" "9999999999999999999999999999999999999999" > "$fixture/state"
out=$(run_pruner "$fixture" --apply || true)
assert "unresolved previous prunes nothing" sh -c "printf '%s\n' \"\$1\" | grep -q 'prune nothing'" _ "$out"

# --- previous equals current ---
fixture=$(new_fixture same-sha)
printf 'current=%s\nprevious=%s\n' "$LIVE" "$LIVE" > "$fixture/state"
out=$(run_pruner "$fixture" --apply || true)
assert "same sha redeploy prunes nothing" sh -c "printf '%s\n' \"\$1\" | grep -q 'prune nothing'" _ "$out"

# --- rm failure continues ---
fixture=$(new_fixture rm-fail)
printf '%s\n' "${REPO}:${OLD1}" > "$fixture/docker/rm_fail"
out=$(run_pruner "$fixture" --apply --before "$BEFORE")
assert "failed rm is logged" sh -c "printf '%s\n' \"\$1\" | grep -q 'removal failed'" _ "$out"
python3 - "$fixture/docker/images.json" "$OLD1" "$OLD2" <<'PY'
import json,sys
images=json.load(open(sys.argv[1]))
old1, old2 = sys.argv[2:]
assert "sha256:"+old1+old1[:24] in images
assert "sha256:"+old2+old2[:24] not in images
PY
assert "other images still removed after one rm failure" test $? -eq 0

# --- listing failure ---
fixture=$(new_fixture list-fail)
out=$(PATH="$fixture/bin:$PATH" FAKE_DOCKER_DIR="$fixture/docker" FAKE_DOCKER_LOG="$fixture/docker.log" \
  FAKE_DOCKER_FAIL_LIST=1 FAKE_REGISTRY="$fixture/registry.map" \
  XV_REGISTRY_CHECK="$root/scripts/test-disk/fake-registry" XV_DEPLOY_STATE="$fixture/state" \
  sh "$root/scripts/prune-store-images.sh" --apply || true)
assert "list failure prunes nothing" sh -c "printf '%s\n' \"\$1\" | grep -q 'prune nothing'" _ "$out"

# --- deploy harness ---
setup_deploy() {
  name=$1
  fixture="$workdir/$name"
  mkdir -p "$fixture/bin" "$fixture/docker" "$fixture/app/scripts"
  setup_bins "$fixture/bin"
  write_base_images "$fixture/docker"
  write_registry_ok "$fixture/registry.map"
  cp "$root/scripts/deploy-pull.sh" "$root/scripts/rollback-pull.sh" \
     "$root/scripts/prune-store-images.sh" "$root/scripts/disk-status.sh" \
     "$fixture/app/scripts/"
  printf 'current=%s\nprevious=%s\n' "$LIVE" "$PREV" > "$fixture/state"
  printf 'IMAGE_TAG=%s\n' "$LIVE" > "$fixture/app/.env"
  : > "$fixture/docker.log"
  printf '%s\n' "$fixture"
}

run_deploy() {
  fixture=$1
  shift
  PATH="$fixture/bin:$PATH" \
  FAKE_DOCKER_DIR="$fixture/docker" \
  FAKE_DOCKER_LOG="$fixture/docker.log" \
  FAKE_REGISTRY="$fixture/registry.map" \
  XV_REGISTRY_CHECK="$root/scripts/test-disk/fake-registry" \
  XV_DEPLOY_STATE="$fixture/state" \
  XV_HEALTH_URL="http://127.0.0.1:9/health" \
  XV_HEALTH_DELAYS="" \
  XV_DISK_PATH="$fixture/app" \
  DF="$fixture/bin/df" \
  DOCKER=docker \
  "$@"
}

# add NEW image for deploy success
add_new_image() {
  fixture=$1
  python3 - "$fixture/docker/images.json" "$NEW" "$REPO" <<'PY'
import json,sys
path, sha, repo = sys.argv[1:4]
images=json.load(open(path))
img_id="sha256:"+sha+sha[:24]
images[img_id]={
  "Created":"2026-12-21T00:00:00Z",
  "RepoTags":[f"{repo}:{sha}"],
  "RepoDigests":[f"{repo}@{img_id}"],
  "Config":{"Labels":{"org.opencontainers.image.revision":sha,"org.opencontainers.image.source":"https://github.com/Ortix008/XV-AIsle"}},
}
json.dump(images, open(path,"w"), indent=2)
PY
}

fixture=$(setup_deploy deploy-ok)
add_new_image "$fixture"
out=$(run_deploy "$fixture" sh "$fixture/app/scripts/deploy-pull.sh" "$NEW")
assert "successful deploy reports deployed" sh -c "printf '%s\n' \"\$1\" | grep -q 'deployed $NEW'" _ "$out"
assert "pruner ran after successful deploy" grep -q "image rm " "$fixture/docker.log"
assert "low-disk line printed after health" sh -c "printf '%s\n' \"\$1\" | grep -q 'disk: 69% used'" _ "$out"
assert "deploy did not call public site" sh -c "! grep -q xvaisle.com \"\$1\"" _ "$fixture/docker.log"

fixture=$(setup_deploy deploy-rollback)
add_new_image "$fixture"
out=$(run_deploy "$fixture" env XV_PULL_ACTION=rollback sh "$fixture/app/scripts/deploy-pull.sh" "$NEW")
assert "rollback reports rolled back" sh -c "printf '%s\n' \"\$1\" | grep -q 'rolled back $NEW'" _ "$out"
assert "pruner does not run on rollback" sh -c "! grep -q 'image rm ' \"\$1\"" _ "$fixture/docker.log"

fixture=$(setup_deploy deploy-fail)
add_new_image "$fixture"
# health fails for the new sha
set +e
out=$(run_deploy "$fixture" env FAKE_HEALTH_CODE=503 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW" 2>&1)
status=$?
set -e
assert "failed deploy exits nonzero" test "$status" -ne 0
assert "pruner does not run after failed deploy" sh -c "! grep -q 'image rm ' \"\$1\"" _ "$fixture/docker.log"

# prune failure does not fail deploy
fixture=$(setup_deploy deploy-prune-fail)
add_new_image "$fixture"
# make pruner fail by removing it after copy? better: point prune to exit 1 via replacing script
printf '#!/bin/sh\nexit 1\n' > "$fixture/app/scripts/prune-store-images.sh"
chmod +x "$fixture/app/scripts/prune-store-images.sh"
set +e
out=$(run_deploy "$fixture" sh "$fixture/app/scripts/deploy-pull.sh" "$NEW" 2>"$fixture/err")
status=$?
set -e
assert "failing pruner does not fail deploy" test "$status" -eq 0
assert "failing pruner logs cleanup skipped" grep -q "image cleanup skipped" "$fixture/err"

# guard under 2 GiB
fixture=$(setup_deploy guard-low)
add_new_image "$fixture"
set +e
out=$(run_deploy "$fixture" env FAKE_DF_AVAIL_KB=2097151 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW" 2>"$fixture/err")
status=$?
set -e
assert "guard blocks under 2 GiB" test "$status" -ne 0
assert "guard message names dry-run pruner" grep -q "prune-store-images.sh" "$fixture/err"
assert "guard does not pull" sh -c "! grep -q 'compose -p xvaisle pull' \"\$1\"" _ "$fixture/docker.log"
assert "guard does not write new current" sh -c "grep -q '^current=$LIVE$' \"\$1\"" _ "$fixture/state"

# guard at 2 GiB
fixture=$(setup_deploy guard-ok)
add_new_image "$fixture"
set +e
out=$(run_deploy "$fixture" env FAKE_DF_AVAIL_KB=2097152 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW")
status=$?
set -e
assert "guard allows 2 GiB available" test "$status" -eq 0

# rollback skips guard
fixture=$(setup_deploy guard-rollback)
add_new_image "$fixture"
set +e
out=$(run_deploy "$fixture" env XV_PULL_ACTION=rollback FAKE_DF_AVAIL_KB=100 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW")
status=$?
set -e
assert "rollback is not blocked by low available space" test "$status" -eq 0

# measurement failure does not block
fixture=$(setup_deploy guard-df-fail)
add_new_image "$fixture"
set +e
out=$(run_deploy "$fixture" env FAKE_DF_FAIL=1 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW" 2>"$fixture/err")
status=$?
set -e
assert "unmeasurable space does not block deploy" test "$status" -eq 0
assert "unmeasurable space logs a warning" grep -q "available space could not be measured" "$fixture/err"

# low disk line
fixture=$(setup_deploy disk-low)
line=$(PATH="$fixture/bin:$PATH" DF="$fixture/bin/df" FAKE_DF_USE_PCT=85 XV_DISK_PATH="$fixture/app" sh "$root/scripts/disk-status.sh")
assert_eq "low-disk line above 80%" "$line" "disk: 85% used - LOW DISK (above 80%)"
set +e
line=$(PATH="$fixture/bin:$PATH" DF="$fixture/bin/df" FAKE_DF_FAIL=1 XV_DISK_PATH="$fixture/app" sh "$root/scripts/disk-status.sh")
status=$?
set -e
assert_eq "disk measurement error prints unknown" "$line" "disk: unknown"
assert "disk measurement error exits 0" test "$status" -eq 0

# deploy low disk still succeeds
fixture=$(setup_deploy deploy-low-disk)
add_new_image "$fixture"
set +e
out=$(run_deploy "$fixture" env FAKE_DF_USE_PCT=85 sh "$fixture/app/scripts/deploy-pull.sh" "$NEW")
status=$?
set -e
assert "low disk does not change deploy exit" test "$status" -eq 0
assert "deploy prints low-disk line" sh -c "printf '%s\n' \"\$1\" | grep -q 'LOW DISK (above 80%)'" _ "$out"

# existing self-test
assert "deploy-pull self-test" sh "$root/scripts/deploy-pull.sh" --self-test

# no public health endpoint in the app
assert "no app health route" sh -c "! find \"\$1/src/app\" -iname '*health*' | grep -q ." _ "$root"

echo "disk-prevention tests: $pass passed, $fail failed"
if [ "$fail" -ne 0 ]; then
  exit 1
fi
