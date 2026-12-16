#!/bin/sh
# Pull an explicit published sha and start it. An explicit sha is required.
# Does not print environment values.
set -eu

state=${XV_DEPLOY_STATE:-/root/xvaisle/.deploy-state}
sha=${1:-}

usage() {
  echo "usage: scripts/rollback-pull.sh <full sha>   (an explicit full sha is required)" >&2
  exit 2
}

if [ -z "$sha" ]; then
  usage
fi

case "$sha" in
  *[!0-9a-f]*)
    usage
    ;;
esac
if [ "${#sha}" -ne 40 ]; then
  usage
fi

export XV_PULL_ACTION=rollback
exec "$(dirname "$0")/deploy-pull.sh" "$sha"
