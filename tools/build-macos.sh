#!/bin/bash
set -euo pipefail

export GOFLAGS="-buildvcs=false"
export MUNDUS_UPDATE_MODE="${MUNDUS_UPDATE_MODE:-cloudflare}"
export MUNDUS_LDFLAGS="-X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientID=${GDRIVE_CLIENT_ID:-} -X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientSecret=${GDRIVE_CLIENT_SECRET:-} -X gitlab.com/bherville/mundus/libs/core/buildconfig.UpdateMode=$MUNDUS_UPDATE_MODE"

ARCH="${ARCH:-arm64}"
case "$ARCH" in
  arm64|amd64|universal) ;;
  *)
    echo "ERROR: Unsupported macOS ARCH '$ARCH'. Expected arm64, amd64, or universal." >&2
    exit 1
    ;;
esac
export ARCH

echo "Building macOS ($ARCH) binaries..."

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VERSION="${APP_VERSION:-$(bash "$SCRIPT_DIR/resolve-version.sh")}"
export APP_VERSION="$VERSION"
echo "Building version: $VERSION"

# Ensure changelog, wails.json, Info.plist, and versioninfo.json match APP_VERSION
node "$SCRIPT_DIR/sync-wails-info.js" --sync-changelog

# Build desktop-frontend if dist assets are not already present
if [ ! -d apps/desktop/frontend/dist/assets ]; then
  echo "Building desktop-frontend dist..."
  if [ -x ./node_modules/.bin/nx ]; then
    ./node_modules/.bin/nx run desktop-frontend:build
  elif command -v pnpm >/dev/null 2>&1; then
    pnpm exec nx run desktop-frontend:build
  fi
fi

if [ ! -d apps/desktop/frontend/dist/assets ] || [ ! -s apps/desktop/frontend/dist/index.html ]; then
  echo "ERROR: apps/desktop/frontend/dist/ is missing built frontend assets." >&2
  exit 1
fi

mkdir -p apps/desktop/build/bin

echo "Building CLI binary (darwin/$ARCH)..."
if [ "$ARCH" = "universal" ]; then
  (cd apps/cli && GOOS=darwin GOARCH=arm64 go build -ldflags "$MUNDUS_LDFLAGS" -o ../desktop/build/bin/mundus-cli-arm64 .)
  (cd apps/cli && GOOS=darwin GOARCH=amd64 go build -ldflags "$MUNDUS_LDFLAGS" -o ../desktop/build/bin/mundus-cli-amd64 .)
  lipo -create -output apps/desktop/build/bin/mundus-cli \
    apps/desktop/build/bin/mundus-cli-arm64 \
    apps/desktop/build/bin/mundus-cli-amd64
  rm -f apps/desktop/build/bin/mundus-cli-arm64 apps/desktop/build/bin/mundus-cli-amd64
else
  (cd apps/cli && GOOS=darwin GOARCH="$ARCH" go build -ldflags "$MUNDUS_LDFLAGS" -o ../desktop/build/bin/mundus-cli .)
fi

echo "Building Desktop bundle (darwin/$ARCH)..."
(cd apps/desktop && wails build -s -m -skipbindings -ldflags "$MUNDUS_LDFLAGS" -platform "darwin/$ARCH")

ARCH="$ARCH" bash "$SCRIPT_DIR/package-macos.sh"

echo "macOS $ARCH build complete."
