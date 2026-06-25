#!/bin/bash
# Resolves the effective release version for the binaries.
#
# Resolution order:
#   1. If APP_VERSION is already set (e.g. injected via determine-version's
#      dotenv artifact), use it verbatim.
#   2. Otherwise, if there are pending changesets, ask changesets for the
#      planned next version WITHOUT mutating any files (changeset status).
#      This guarantees the binary embeds the SAME version the release job
#      will tag, even when the dotenv artifact is missing.
#   3. Otherwise fall back to the committed root package.json version.
#
# Prints the resolved version to stdout. Exits non-zero if it cannot resolve
# a non-empty version (fail-loud instead of silently shipping a stale value).
set -e

if [ -n "$APP_VERSION" ]; then
  echo "$APP_VERSION"
  exit 0
fi

CHANGESETS=$(ls .changeset/*.md 2>/dev/null | grep -v 'README.md' || true)
CURRENT=$(node -p "require('./package.json').version")
RESOLVED="$CURRENT"

if [ -n "$CHANGESETS" ]; then
  # Ask changesets for the planned next version without mutating any files.
  STATUS_FILE="$(mktemp).json"
  if pnpm changeset status --output "$STATUS_FILE" >/dev/null 2>&1; then
    # changeset status emits { "releases": [{ "name": "...", "newVersion": "x.y.z" }, ...] }
    NEXT=$(node -e "
      try {
        const fs = require('fs');
        const s = JSON.parse(fs.readFileSync('$STATUS_FILE', 'utf8'));
        const root = (s.releases || []).find(r => r.name === 'mundus') || (s.releases || [])[0];
        process.stdout.write(root && root.newVersion ? root.newVersion : '');
      } catch (e) { process.stdout.write(''); }
    ")
    [ -n "$NEXT" ] && RESOLVED="$NEXT"
  fi
  rm -f "$STATUS_FILE"
fi

if [ -z "$RESOLVED" ] || [ "$RESOLVED" = "undefined" ]; then
  echo "ERROR: could not resolve a release version" >&2
  exit 1
fi

echo "$RESOLVED"
