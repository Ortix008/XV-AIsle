#!/bin/sh
# Remove unused CI store images after a verified successful deploy.
# Dry-run by default. Pass --apply to remove. Never prints tokens or env values.
# POSIX sh. Uses docker, curl, jq, and timeout.

set -u

DOCKER=${DOCKER:-docker}
CURL=${CURL:-curl}
JQ=${JQ:-jq}
TIMEOUT=${TIMEOUT:-timeout}
state=${XV_DEPLOY_STATE:-/root/xvaisle/.deploy-state}
registry_timeout=${XV_REGISTRY_TIMEOUT:-15}
prune_budget=${XV_PRUNE_BUDGET_SEC:-120}
repo=ghcr.io/ortix008/xv-aisle-store
tag_re='^ghcr\.io/ortix008/xv-aisle-store:[0-9a-f]{40}$'

apply=0
before=""
usage() {
  echo "usage: scripts/prune-store-images.sh [--apply] [--before <full sha>]"
  echo "Dry-run by default. --apply removes eligible unused CI sha images."
}

while [ $# -gt 0 ]; do
  case "$1" in
    --help|-h)
      usage
      exit 0
      ;;
    --apply)
      apply=1
      shift
      ;;
    --before)
      before=${2:-}
      shift 2 || {
        echo "prune nothing: --before needs a full sha" >&2
        exit 2
      }
      ;;
    *)
      usage >&2
      exit 2
      ;;
  esac
done

kept_lines=""
removed_lines=""
skipped_lines=""
error_lines=""

note_kept() {
  kept_lines="${kept_lines}$1
"
}
note_removed() {
  removed_lines="${removed_lines}$1
"
}
note_skipped() {
  skipped_lines="${skipped_lines}$1
"
}
note_error() {
  error_lines="${error_lines}$1
"
}

print_summary() {
  echo "kept:"
  if [ -n "$kept_lines" ]; then
    printf '%s' "$kept_lines" | sed '/^$/d' | sed 's/^/  /'
  else
    echo "  (none)"
  fi
  if [ "$apply" -eq 1 ]; then
    echo "removed:"
  else
    echo "would-remove:"
  fi
  if [ -n "$removed_lines" ]; then
    printf '%s' "$removed_lines" | sed '/^$/d' | sed 's/^/  /'
  else
    echo "  (none)"
  fi
  echo "skipped:"
  if [ -n "$skipped_lines" ]; then
    printf '%s' "$skipped_lines" | sed '/^$/d' | sed 's/^/  /'
  else
    echo "  (none)"
  fi
  echo "errors:"
  if [ -n "$error_lines" ]; then
    printf '%s' "$error_lines" | sed '/^$/d' | sed 's/^/  /'
  else
    echo "  (none)"
  fi
}

prune_nothing() {
  echo "prune nothing: $1"
  print_summary
  exit 0
}

is_full_sha() {
  printf '%s' "$1" | grep -Eq '^[0-9a-f]{40}$'
}

normalize_digest() {
  d=$1
  case "$d" in
    sha256:*)
      printf '%s\n' "$d"
      ;;
    [0-9a-f][0-9a-f]*)
      printf 'sha256:%s\n' "$d"
      ;;
    *)
      printf '%s\n' "$d"
      ;;
  esac
}

# --- state file ---
if [ ! -f "$state" ] || [ ! -r "$state" ]; then
  prune_nothing "state file is missing or unreadable"
fi

current_count=$(grep -c '^current=' "$state" 2>/dev/null || true)
previous_count=$(grep -c '^previous=' "$state" 2>/dev/null || true)
if [ "$current_count" != "1" ] || [ "$previous_count" != "1" ]; then
  prune_nothing "state file parse is ambiguous"
fi

current=$(sed -n 's/^current=//p' "$state" | head -n 1)
previous=$(sed -n 's/^previous=//p' "$state" | head -n 1)
digest_line=$(sed -n 's/^digest=//p' "$state" | head -n 1)

if ! is_full_sha "$current"; then
  prune_nothing "live sha in the state file cannot be identified"
fi
if ! is_full_sha "$previous"; then
  prune_nothing "previous image cannot be identified"
fi
if [ "$previous" = "$current" ]; then
  prune_nothing "previous= equals current= (same sha redeploy)"
fi

if [ -n "$before" ] && ! is_full_sha "$before"; then
  before=""
fi

# --- docker listing ---
if ! command -v "$JQ" >/dev/null 2>&1; then
  prune_nothing "jq is not available"
fi

if ! image_ids=$("$DOCKER" image ls -aq --no-trunc 2>/dev/null); then
  prune_nothing "listing images failed"
fi
if ! container_ids=$("$DOCKER" ps -aq --no-trunc 2>/dev/null); then
  prune_nothing "listing containers failed"
fi

store_cid=$("$DOCKER" compose -p xvaisle ps -q store 2>/dev/null || true)
if [ -z "$store_cid" ]; then
  prune_nothing "live image cannot be identified"
fi
live_id=$("$DOCKER" inspect --format '{{.Image}}' "$store_cid" 2>/dev/null || true)
if [ -z "$live_id" ]; then
  prune_nothing "live image cannot be identified"
fi
live_id=$(normalize_digest "$live_id")

# Collect unique image ids
id_list=""
for raw in $image_ids; do
  nid=$(normalize_digest "$raw")
  case " $id_list " in
    *" $nid "*) ;;
    *) id_list="$id_list $nid" ;;
  esac
done

inspect_image() {
  "$DOCKER" image inspect "$1" 2>/dev/null
}

live_json=""
live_revision=""
live_created=""
previous_id=""
previous_found=0

# Used image ids from every container, running or stopped.
used_ids=""
for cid in $container_ids; do
  cimg=$("$DOCKER" inspect --format '{{.Image}}' "$cid" 2>/dev/null || true)
  if [ -z "$cimg" ]; then
    prune_nothing "listing containers failed"
  fi
  cimg=$(normalize_digest "$cimg")
  used_ids="$used_ids $cimg"
done

# Temp dir for per-image metadata: id|created|sha|ref|ci_ok
meta=$(mktemp)
trap 'rm -f "$meta"' EXIT

for nid in $id_list; do
  json=$(inspect_image "$nid" || true)
  if [ -z "$json" ]; then
    prune_nothing "image inspect parse is ambiguous"
  fi
  count=$(printf '%s' "$json" | "$JQ" 'length' 2>/dev/null || true)
  if [ "$count" != "1" ]; then
    prune_nothing "image inspect parse is ambiguous"
  fi
  img_id=$(printf '%s' "$json" | "$JQ" -r '.[0].Id // empty')
  created=$(printf '%s' "$json" | "$JQ" -r '.[0].Created // empty')
  tags=$(printf '%s' "$json" | "$JQ" -r '.[0].RepoTags // [] | .[]' 2>/dev/null || true)
  revision=$(printf '%s' "$json" | "$JQ" -r '.[0].Config.Labels["org.opencontainers.image.revision"] // empty')
  if [ -z "$img_id" ] || [ -z "$created" ]; then
    prune_nothing "image inspect parse is ambiguous"
  fi
  img_id=$(normalize_digest "$img_id")

  if [ "$img_id" = "$live_id" ] || [ "$nid" = "$live_id" ]; then
    live_json=$json
    live_revision=$revision
    live_created=$created
  fi

  tag_count=0
  sha_tag=""
  other_tag=0
  for tag in $tags; do
    tag_count=$((tag_count + 1))
    if printf '%s' "$tag" | grep -Eq "$tag_re"; then
      this_sha=${tag##*:}
      if [ -z "$sha_tag" ]; then
        sha_tag=$this_sha
      elif [ "$sha_tag" != "$this_sha" ]; then
        other_tag=1
      fi
    else
      other_tag=1
    fi
  done

  ci_ok=0
  ref=""
  if [ "$tag_count" -ge 1 ] && [ "$other_tag" -eq 0 ] && [ -n "$sha_tag" ] && [ "$revision" = "$sha_tag" ]; then
    ci_ok=1
    ref="${repo}:${sha_tag}"
  fi

  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$img_id" "$created" "$sha_tag" "$ref" "$ci_ok" "$revision" >> "$meta"

  if [ "$revision" = "$previous" ] || [ "$sha_tag" = "$previous" ]; then
    previous_id=$img_id
    previous_found=1
  fi
done

if [ -z "$live_json" ] || [ -z "$live_revision" ]; then
  prune_nothing "live image cannot be identified"
fi
if [ "$live_revision" != "$current" ]; then
  prune_nothing "live image does not agree with current= in the state file"
fi
if [ "$previous_found" -ne 1 ] || [ -z "$previous_id" ]; then
  prune_nothing "previous image cannot be identified"
fi

# Kept set: live, previous, and one more rollback image.
third_id=""
third_reason=""

if [ -n "$before" ] && [ "$before" != "$current" ] && [ "$before" != "$previous" ]; then
  before_id=$(awk -F '\t' -v sha="$before" '$5=="1" && $3==sha { print $1; exit }' "$meta")
  if [ -n "$before_id" ] && [ "$before_id" != "$live_id" ] && [ "$before_id" != "$previous_id" ]; then
    third_id=$before_id
    third_reason="before this deploy"
  fi
fi

if [ -z "$third_id" ]; then
  # Most recent remaining CI sha image created no later than the live image.
  # Chosen from tag+label rules BEFORE the registry check.
  third_id=$(awk -F '\t' -v live="$live_id" -v prev="$previous_id" -v live_created="$live_created" '
    $5=="1" && $1!=live && $1!=prev && $2<=live_created {
      if (best=="" || $2>best_created) { best=$1; best_created=$2 }
    }
    END { print best }
  ' "$meta")
  if [ -n "$third_id" ]; then
    third_reason="creation time"
  fi
fi

in_kept() {
  id=$1
  [ "$id" = "$live_id" ] && return 0
  [ "$id" = "$previous_id" ] && return 0
  [ -n "$third_id" ] && [ "$id" = "$third_id" ] && return 0
  return 1
}

note_kept "$live_id live current=$current"
note_kept "$previous_id previous=$previous"
if [ -n "$third_id" ]; then
  note_kept "$third_id extra rollback ($third_reason)"
fi

digest_names() {
  id=$1
  sha=$2
  [ -z "$digest_line" ] && return 1
  case "$digest_line" in
    *"$id"*) return 0 ;;
  esac
  if [ -n "$sha" ]; then
    case "$digest_line" in
      *"$sha"*) return 0 ;;
    esac
  fi
  return 1
}

image_in_use() {
  id=$1
  case " $used_ids " in
    *" $id "*) return 0 ;;
  esac
  return 1
}

refresh_used() {
  if ! container_ids=$("$DOCKER" ps -aq --no-trunc 2>/dev/null); then
    return 1
  fi
  used_ids=""
  for cid in $container_ids; do
    cimg=$("$DOCKER" inspect --format '{{.Image}}' "$cid" 2>/dev/null || true)
    if [ -z "$cimg" ]; then
      return 1
    fi
    used_ids="$used_ids $(normalize_digest "$cimg")"
  done
  return 0
}

registry_confirms() {
  sha=$1
  want=$2
  want=$(normalize_digest "$want")

  if [ -n "${XV_REGISTRY_CHECK:-}" ]; then
    "$XV_REGISTRY_CHECK" "$sha" "$want"
    return $?
  fi

  token_json=""
  if ! token_json=$("$TIMEOUT" "$registry_timeout" "$CURL" -sS --max-time "$registry_timeout" \
    "https://ghcr.io/token?scope=repository:ortix008/xv-aisle-store:pull" 2>/dev/null); then
    return 1
  fi
  token=$(printf '%s' "$token_json" | "$JQ" -r '.token // empty' 2>/dev/null || true)
  if [ -z "$token" ]; then
    return 1
  fi

  hdr=$(mktemp)
  code=""
  if ! code=$("$TIMEOUT" "$registry_timeout" "$CURL" -sS -o /dev/null -D "$hdr" -w '%{http_code}' \
    --max-time "$registry_timeout" \
    -H "Authorization: Bearer ${token}" \
    -H "Accept: application/vnd.oci.image.index.v1+json" \
    -H "Accept: application/vnd.docker.distribution.manifest.list.v2+json" \
    -H "Accept: application/vnd.oci.image.manifest.v1+json" \
    -H "Accept: application/vnd.docker.distribution.manifest.v2+json" \
    "https://ghcr.io/v2/ortix008/xv-aisle-store/manifests/${sha}" 2>/dev/null); then
    rm -f "$hdr"
    unset token token_json
    return 1
  fi
  got=$(awk 'BEGIN{IGNORECASE=1} /^Docker-Content-Digest:/ { sub(/\r$/, "", $2); print $2; exit }' "$hdr")
  rm -f "$hdr"
  unset token token_json
  [ "$code" = "200" ] || return 1
  [ -n "$got" ] || return 1
  got=$(normalize_digest "$got")
  [ "$got" = "$want" ]
}

started=$(date +%s)
budget_exhausted=0

# Walk every listed image
while IFS="$(printf '\t')" read -r img_id created sha_tag ref ci_ok revision; do
  [ -z "$img_id" ] && continue

  if in_kept "$img_id"; then
    note_skipped "$img_id kept set"
    continue
  fi

  if [ "$ci_ok" != "1" ]; then
    note_skipped "$img_id not a CI sha-only image"
    continue
  fi

  if digest_names "$img_id" "$sha_tag"; then
    note_skipped "$ref named by the state digest line"
    continue
  fi

  if image_in_use "$img_id"; then
    note_skipped "$ref used by a container"
    continue
  fi

  now=$(date +%s)
  if [ $((now - started)) -ge "$prune_budget" ]; then
    budget_exhausted=1
  fi
  if [ "$budget_exhausted" -eq 1 ]; then
    note_skipped "$ref registry check skipped: time budget reached"
    continue
  fi

  if ! registry_confirms "$sha_tag" "$img_id"; then
    note_skipped "$ref registry check failed"
    continue
  fi

  if [ "$apply" -eq 0 ]; then
    note_removed "$ref"
    continue
  fi

  if ! refresh_used; then
    note_error "$ref re-check of containers failed; skipped"
    continue
  fi
  if image_in_use "$img_id"; then
    note_skipped "$ref used by a container"
    continue
  fi
  if in_kept "$img_id"; then
    note_skipped "$img_id kept set"
    continue
  fi

  if "$DOCKER" image rm "$ref"; then
    note_removed "$ref"
  else
    note_error "$ref removal failed"
  fi
done < "$meta"

print_summary
exit 0
