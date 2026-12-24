#!/usr/bin/env bash
# Builds and deploys one Vercel project, then confirms that its public address serves this release.
# Usage: deploy.sh <production URL>
# Needs: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID, RELEASE_SHA
set -euo pipefail

production_url=$1

# Remove the settings and build output of the project that was deployed before this one.
rm -rf .vercel apps/*/.vercel
vercel pull --yes --environment=production
vercel build --prod
vercel deploy --prebuilt --prod --yes --meta "releaseSha=$RELEASE_SHA"

live_sha=$(vercel api "/v13/deployments/${production_url#https://}" --raw | jq --raw-output '.meta.releaseSha')
if [[ "$live_sha" != "$RELEASE_SHA" ]]; then
  echo "::error::$production_url serves $live_sha instead of $RELEASE_SHA"
  exit 1
fi
echo "$production_url serves $RELEASE_SHA"
