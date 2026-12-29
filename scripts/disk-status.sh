#!/bin/sh
# Report host disk use for the deploy directory. Informational only.
# Always exits 0. Never prints environment values.
# Usage:
#   sh scripts/disk-status.sh
#   sh scripts/disk-status.sh --available-kb

set -u

DF=${DF:-df}
mode=line
if [ "${1:-}" = "--available-kb" ]; then
  mode=available
elif [ "${1:-}" = "--help" ]; then
  echo "usage: scripts/disk-status.sh [--available-kb]"
  exit 0
fi

script_dir=$(CDPATH='' cd -- "$(dirname "$0")" && pwd)
disk_path=${XV_DISK_PATH:-$script_dir/..}
if [ ! -d "$disk_path" ]; then
  disk_path=/
fi

measure() {
  # GNU df -Pk: 1024-byte blocks, POSIX layout, one filesystem per line.
  "$DF" -Pk "$disk_path" 2>/dev/null | awk 'NR==2 { avail=$4; pct=$5; gsub(/%/, "", pct); print avail, pct }'
}

reading=$(measure || true)
avail=$(printf '%s\n' "$reading" | awk '{ print $1 }')
pct=$(printf '%s\n' "$reading" | awk '{ print $2 }')

if [ "$mode" = "available" ]; then
  case "$avail" in
    ''|*[!0-9]*)
      exit 1
      ;;
  esac
  printf '%s\n' "$avail"
  exit 0
fi

case "$pct" in
  ''|*[!0-9]*)
    echo "disk: unknown"
    exit 0
    ;;
esac

if [ "$pct" -gt 80 ]; then
  echo "disk: ${pct}% used - LOW DISK (above 80%)"
else
  echo "disk: ${pct}% used"
fi
exit 0
