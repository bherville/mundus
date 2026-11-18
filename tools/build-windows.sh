#!/bin/bash
set -e

export GOFLAGS="-buildvcs=false"
export MUNDUS_UPDATE_MODE="${MUNDUS_UPDATE_MODE:-cloudflare}"
export MUNDUS_LDFLAGS="-X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientID=$GDRIVE_CLIENT_ID -X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientSecret=$GDRIVE_CLIENT_SECRET -X gitlab.com/bherville/mundus/libs/core/buildconfig.UpdateMode=$MUNDUS_UPDATE_MODE"

echo "Building Windows AMD64 binaries..."

# Resolve the effective release version (applies pending changesets if the
# determine-version dotenv was not injected) instead of silently using the
# pre-bump package.json, which caused binaries to be one version behind.
VERSION=$(bash "$(dirname "$0")/resolve-version.sh")
# Export so the Nx 'build' input { "env": "APP_VERSION" } busts the cache on a version bump
export APP_VERSION="$VERSION"
echo "Building version: $VERSION"

# Ensure desktop changelog includes latest aggregated notes (and synthesizes pending changesets if needed)
node "$(dirname "$0")/sync-app-changelog.js" --target-version "$VERSION" || true

# Sync version and B2 credentials into wails.json info block
node -e "
  const fs = require('fs');
  const wj = JSON.parse(fs.readFileSync('apps/desktop/wails.json', 'utf8'));
  if (wj.info) { 
    wj.info.productVersion = '$VERSION';
    if (process.env.B2_READ_KEY_ID) wj.info.b2ReadKeyId = process.env.B2_READ_KEY_ID;
    if (process.env.B2_READ_APP_KEY) wj.info.b2ReadAppKey = process.env.B2_READ_APP_KEY;
    if (process.env.B2_ADDON_READ_KEY_ID) wj.info.b2AddonReadKeyId = process.env.B2_ADDON_READ_KEY_ID;
    if (process.env.B2_ADDON_READ_APP_KEY) wj.info.b2AddonReadAppKey = process.env.B2_ADDON_READ_APP_KEY;
    if (process.env.B2_BUCKET_NAME) wj.info.b2BucketName = process.env.B2_BUCKET_NAME;
  }
  fs.writeFileSync('apps/desktop/wails.json', JSON.stringify(wj, null, 2) + '\n');
"

# Sync version into CLI versioninfo.json
node -e "
  const fs = require('fs');
  const vi = JSON.parse(fs.readFileSync('apps/cli/versioninfo.json', 'utf8'));
  const parts = '$VERSION'.split('.').map(Number);
  vi.FixedFileInfo.FileVersion = { Major: parts[0]||0, Minor: parts[1]||0, Patch: parts[2]||0, Build: 0 };
  vi.FixedFileInfo.ProductVersion = { Major: parts[0]||0, Minor: parts[1]||0, Patch: parts[2]||0, Build: 0 };
  vi.StringFileInfo.FileVersion = '$VERSION.0';
  vi.StringFileInfo.ProductVersion = '$VERSION.0';
  fs.writeFileSync('apps/cli/versioninfo.json', JSON.stringify(vi, null, 2) + '\n');
"

# Build desktop first — this generates build/windows/icon.ico from appicon.png
rm -f apps/desktop/build/windows/icon.ico
mkdir -p apps/desktop/build/bin
echo "Building Desktop binary (windows/amd64)..."
if [ ! -d apps/desktop/frontend/dist/assets ] || [ ! -s apps/desktop/frontend/dist/index.html ]; then
  echo "ERROR: apps/desktop/frontend/dist/ is missing built frontend assets." >&2
  exit 1
fi
(cd apps/desktop && wails build -s -m -skipbindings -ldflags "$MUNDUS_LDFLAGS" -tags webkit2_41 -webview2 embed -platform windows/amd64)

# Generate Windows resources for CLI (icon + version info)
# Must happen after desktop build since it references build/windows/icon.ico
echo "Generating CLI Windows resources and building CLI binary..."
(cd apps/cli && go generate && GOOS=windows GOARCH=amd64 go build -ldflags "$MUNDUS_LDFLAGS" -o ../desktop/build/bin/mundus-cli.exe .)

bash tools/package-windows.sh

echo "Windows AMD64 build complete."
