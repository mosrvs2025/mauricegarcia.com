#!/usr/bin/env bash
# Log finished, public work in one step: add the entry, validate, open a PR and (when allowed) turn on auto-merge.
#
#   npm run buildlog:ship -- --project "Seven Skies" --title "..." --summary "..." --status shipped --link live="Play=https://..." --tag game
#
# Takes exactly the arguments of `npm run buildlog:add` (see docs/BUILD_LOG.md). Run it from a clean checkout of this repo.
# Once the PR merges, Vercel deploys the feed and the Ultron Discord bot posts the entry to #build-log within ~15 minutes.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "Working tree not clean; commit or stash first." >&2; exit 1; }
git fetch -q origin main
branch="buildlog/$(date +%Y%m%d-%H%M%S)"
git checkout -q -b "$branch" origin/main
npm run -s buildlog:add -- "$@"
npm run -s content:validate
npm test >/dev/null
title=$(git diff -U0 content/build-log.json | sed -n 's/^+ *"title": "\(.*\)",$/\1/p' | head -1)
git add content/build-log.json
git commit -q -m "Build log: ${title:-new entry}"
git push -q -u origin "$branch"
url=$(gh pr create --base main --head "$branch" --title "Build log: ${title:-new entry}" --body "Adds a public Build Log entry via \`npm run buildlog:ship\`. Validated with \`content:validate\` and tests.")
echo "$url"
gh pr merge "$url" --auto --squash >/dev/null 2>&1 && echo "Auto-merge on: merges when checks pass." || echo "Auto-merge not available; merge $url once checks pass."
