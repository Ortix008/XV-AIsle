#!/bin/sh
# Pull a published store image and start it. Does not print environment values.
set -eu

# $1 good sha, $2 failed sha, $3 previous= recorded before the failed deploy.
# previous must not become the failed sha.
rollback_state_lines() {
  good=$1
  failed=$2
  prior=${3:-}
  if [ -z "$prior" ] || [ "$prior" = "$failed" ]; then
    prior=$good
  fi
  printf 'current=%s\nprevious=%s\n' "$good" "$prior"
}

if [ "${1:-}" = "--self-test" ]; then
  fail=0
  expect() {
    got=$(rollback_state_lines "$1" "$2" "$3")
    want=$4
    if [ "$got" != "$want" ]; then
      echo "deploy-state self-test failed" >&2
      fail=1
    fi
  }
  expect aaa bbb zzz "$(printf 'current=aaa\nprevious=zzz\n')"
  expect aaa bbb bbb "$(printf 'current=aaa\nprevious=aaa\n')"
  expect aaa bbb "" "$(printf 'current=aaa\nprevious=aaa\n')"
  exit "$fail"
fi

script_dir=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
DOCKER=${DOCKER:-docker}
state=${XV_DEPLOY_STATE:-/root/xvaisle/.deploy-state}
health_url=${XV_HEALTH_URL:-https://xvaisle.com}
# 2 GiB in 1024-byte blocks, matching df -Pk.
min_available_kb=2097152

sha=${1:-}
case "$sha" in
  *[!0-9a-f]*)
    echo "usage: scripts/deploy-pull.sh <full sha>" >&2
    exit 2
    ;;
  "")
    echo "usage: scripts/deploy-pull.sh <full sha>" >&2
    exit 2
    ;;
esac
if [ "${#sha}" -ne 40 ]; then
  echo "usage: scripts/deploy-pull.sh <full sha>" >&2
  exit 2
fi

cd "$script_dir/.."

disk_line() {
  sh "$script_dir/disk-status.sh" || true
}

# Refuse a normal deploy when the host disk has less than 2 GiB available.
# Rollbacks skip this guard so a recovery can always run. A failed measurement
# does not block the deploy. Cleanup is not run here.
require_available_space() {
  if [ "${XV_PULL_ACTION:-deploy}" = "rollback" ]; then
    return 0
  fi
  kb=""
  if ! kb=$(sh "$script_dir/disk-status.sh" --available-kb 2>/dev/null); then
    echo "available space could not be measured; continuing" >&2
    return 0
  fi
  case "$kb" in
    ''|*[!0-9]*)
      echo "available space could not be measured; continuing" >&2
      return 0
      ;;
  esac
  if [ "$kb" -lt "$min_available_kb" ]; then
    echo "available space is below 2 GiB; deploy stopped before any change" >&2
    echo "review with: sh scripts/prune-store-images.sh" >&2
    echo "if the list looks right, run: sh scripts/prune-store-images.sh --apply" >&2
    echo "then retry the deploy" >&2
    exit 1
  fi
}

running_sha() {
  container=$("$DOCKER" compose -p xvaisle ps -q store 2>/dev/null || true)
  if [ -z "$container" ]; then
    return 0
  fi
  image=$("$DOCKER" inspect --format '{{.Image}}' "$container")
  "$DOCKER" image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image" 2>/dev/null || true
}

write_state() {
  current=$1
  previous=$2
  mkdir -p "$(dirname "$state")"
  printf 'current=%s\nprevious=%s\n' "$current" "$previous" > "$state"
}

healthy() {
  target=$1
  container=$("$DOCKER" compose -p xvaisle ps -q store 2>/dev/null || true)
  if [ -z "$container" ]; then
    return 1
  fi
  image=$("$DOCKER" inspect --format '{{.Image}}' "$container")
  revision=$("$DOCKER" image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image" 2>/dev/null || true)
  if [ "$revision" != "$target" ]; then
    return 1
  fi
  code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$health_url" || echo 000)
  [ "$code" = "200" ]
}

wait_healthy() {
  target=$1
  if healthy "$target"; then
    return 0
  fi
  delays=${XV_HEALTH_DELAYS-2 4 8 16 30 30}
  for delay in $delays; do
    sleep "$delay"
    if healthy "$target"; then
      return 0
    fi
  done
  return 1
}

require_available_space

before=""
if [ -f "$state" ]; then
  before=$(sed -n 's/^previous=//p' "$state" | head -n 1)
fi
old=$(running_sha || true)
if [ -n "$old" ]; then
  write_state "$old" "$old"
fi

IMAGE_TAG="$sha" "$DOCKER" compose -p xvaisle pull store
IMAGE_TAG="$sha" "$DOCKER" compose -p xvaisle up -d

if wait_healthy "$sha"; then
  write_state "$sha" "$old"
  # Keep the compose pin and the recorded digest on the image that is now live.
  pin_env="$script_dir/../.env"
  if [ -f "$pin_env" ]; then
    if grep -q '^IMAGE_TAG=' "$pin_env"; then
      sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$sha/" "$pin_env"
    else
      printf '\nIMAGE_TAG=%s\n' "$sha" >> "$pin_env"
    fi
  fi
  digest=$("$DOCKER" image inspect --format '{{index .RepoDigests 0}}' "ghcr.io/ortix008/xv-aisle-store:$sha" 2>/dev/null || true)
  printf 'digest=%s\n' "$digest" >> "$state"
  disk_line
  if [ "${XV_PULL_ACTION:-deploy}" = "rollback" ]; then
    echo "rolled back $sha"
  else
    echo "deployed $sha"
    prune_args="--apply"
    if [ -n "$before" ]; then
      prune_args="$prune_args --before $before"
    fi
    # Cleanup must never change the deploy exit status.
    # shellcheck disable=SC2086
    sh "$script_dir/prune-store-images.sh" $prune_args || echo "image cleanup skipped" >&2
    disk_line
  fi
  exit 0
fi

echo "$health_url did not stay healthy on $sha" >&2
if [ "${XV_PULL_ACTION:-deploy}" = "rollback" ] || [ -z "$old" ] || [ "$old" = "$sha" ]; then
  echo "no further rollback was started" >&2
  exit 1
fi

echo "rolling back to $old" >&2
if XV_PULL_ACTION=rollback "$0" "$old"; then
  # The rollback records the failed image as previous. Put the last known good back.
  rollback_state_lines "$old" "$sha" "$before" > "$state"
  echo "rolled back to $old after $sha failed" >&2
else
  echo "rollback to $old did not become healthy" >&2
fi
exit 1
