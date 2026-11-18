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
export APP_VERSION="$VERSION"
echo "Building version: $VERSION"

# Ensure changelog, wails.json, and versioninfo.json match APP_VERSION
node "$(dirname "$0")/sync-wails-info.js" --sync-changelog

# Build desktop-frontend if dist assets are not already present (e.g. local runs)
if [ ! -d apps/desktop/frontend/dist/assets ] && [ -x ./node_modules/.bin/nx ]; then
  echo "Building desktop-frontend dist..."
  ./node_modules/.bin/nx run desktop-frontend:build
fi

if [ ! -d apps/desktop/frontend/dist/assets ] || [ ! -s apps/desktop/frontend/dist/index.html ]; then
  echo "ERROR: apps/desktop/frontend/dist/ is missing built frontend assets." >&2
  exit 1
fi

# Build desktop first — this generates build/windows/icon.ico from appicon.png
rm -f apps/desktop/build/windows/icon.ico
mkdir -p apps/desktop/build/bin
echo "Building Desktop binary (windows/amd64)..."
(cd apps/desktop && wails build -s -m -skipbindings -ldflags "$MUNDUS_LDFLAGS" -tags webkit2_41 -webview2 embed -platform windows/amd64)

# Generate Windows resources for CLI (icon + version info)
# Must happen after desktop build since it references build/windows/icon.ico
echo "Generating CLI Windows resources and building CLI binary..."
(cd apps/cli && go generate && GOOS=windows GOARCH=amd64 go build -ldflags "$MUNDUS_LDFLAGS" -o ../desktop/build/bin/mundus-cli.exe .)

bash tools/package-windows.sh

echo "Windows AMD64 build complete."
