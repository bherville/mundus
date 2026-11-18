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
  # Only invoke the changeset CLI if local node_modules is already extracted;
  # otherwise use a fast pure-Node parser so we never trigger an implicit pnpm install.
  STATUS_FILE="$(mktemp).json"
  if [ -x "./node_modules/.bin/changeset" ] && ./node_modules/.bin/changeset status --output "$STATUS_FILE" >/dev/null 2>&1; then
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
  else
    NEXT=$(node -e "
      try {
        const fs = require('fs');
        let fixedPkgs = new Set(['mundus', 'desktop-frontend', 'desktop-backend', 'cli', 'core', 'tools']);
        try {
          const cfg = JSON.parse(fs.readFileSync('.changeset/config.json', 'utf8'));
          if (Array.isArray(cfg.fixed) && Array.isArray(cfg.fixed[0])) {
            fixedPkgs = new Set(cfg.fixed[0]);
          }
        } catch {}
        const files = fs.readdirSync('.changeset').filter(f => f.endsWith('.md') && f !== 'README.md');
        let bump = '';
        const order = { '': 0, patch: 1, minor: 2, major: 3 };
        for (const f of files) {
          const content = fs.readFileSync('.changeset/' + f, 'utf8');
          const m = content.match(/^---\\r?\\n([\\s\\S]*?)\\r?\\n---/);
          if (!m) continue;
          for (const line of m[1].split(/\\r?\\n/)) {
            const parts = line.split(':');
            if (parts.length < 2) continue;
            const pkg = parts[0].trim().replace(/['\"]/g, '');
            const b = parts.slice(1).join(':').trim().replace(/['\"]/g, '');
            if (fixedPkgs.has(pkg) && order[b] > order[bump]) bump = b;
          }
        }
        const p = '$CURRENT'.split('.').map(Number);
        if (bump === 'major') process.stdout.write((p[0]+1) + '.0.0');
        else if (bump === 'minor') process.stdout.write(p[0] + '.' + (p[1]+1) + '.0');
        else if (bump === 'patch') process.stdout.write(p[0] + '.' + p[1] + '.' + (p[2]+1));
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
