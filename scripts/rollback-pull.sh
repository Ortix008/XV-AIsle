#!/bin/sh
# Pull an explicit published sha and start it. An explicit sha is required.
# Does not print environment values.
set -eu

state=${XV_DEPLOY_STATE:-/root/xvaisle/.deploy-state}
sha=${1:-}

if [ -z "$sha" ]; then
  echo "usage: scripts/rollback-pull.sh <full sha>   (an explicit sha is required)" >&2
  exit 2
fi

case "$sha" in
  *[!0-9a-f]* | "")
    echo "no previous sha is recorded" >&2
    exit 2
    ;;
esac
if [ "${#sha}" -ne 40 ]; then
    echo "usage: scripts/rollback-pull.sh <full sha>   (an explicit sha is required)" >&2
  exit 2
fi

export XV_PULL_ACTION=rollback
exec "$(dirname "$0")/deploy-pull.sh" "$sha"
