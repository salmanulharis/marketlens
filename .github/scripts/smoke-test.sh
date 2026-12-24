#!/usr/bin/env bash
# Checks the live site without changing anything: the watchlist is shared with real visitors.
# Usage: smoke-test.sh <web URL>
set -euo pipefail

web_url=$1

get() {
  curl --silent --show-error --retry 5 --retry-connrefused --max-time 30 "$@"
}

check() {
  local name=$1 filter=$2 path=$3
  if get "$web_url$path" | jq --exit-status "$filter" > /dev/null; then
    echo "ok: $name"
  else
    echo "::error::Smoke test failed: $name"
    exit 1
  fi
}

for page in / /watchlist; do
  # A new deployment can answer 404 for a few seconds, so retry that too.
  get --fail --retry-all-errors "$web_url$page" | grep --quiet MarketLens
  echo "ok: page $page"
done
check 'API and database are reachable through the web app' '.status == "ok"' /api/health
check 'stocks are listed' 'length > 0' /api/instruments
check 'the latest brief has a date and cards' '(.date | length == 10) and (.cards | type == "array")' /api/brief
check 'invalid dates are rejected' '.code == "INVALID_DATE"' '/api/brief?date=2026-02-30'
