#!/bin/bash
set -e

export GOFLAGS="-buildvcs=false"
export MUNDUS_LDFLAGS="-X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientID=$GDRIVE_CLIENT_ID -X gitlab.com/bherville/mundus/libs/core/backup.gdriveClientSecret=$GDRIVE_CLIENT_SECRET"


# Detect architecture
DPKG_ARCH=$(dpkg --print-architecture)
if [ "$DPKG_ARCH" = "arm64" ]; then
  export ARCH="arm64"
  NX_CONFIG="linux-arm64"
else
  export ARCH="amd64"
  NX_CONFIG="linux-amd64"
fi

echo "Building Linux $ARCH binaries..."

# Resolve the effective release version (applies pending changesets if the
# determine-version dotenv was not injected) instead of silently using the
# pre-bump package.json, which caused binaries to be one version behind.
VERSION=$(bash "$(dirname "$0")/resolve-version.sh")
# Export so the Nx 'build' input { "env": "APP_VERSION" } busts the cache on a version bump
export APP_VERSION="$VERSION"
echo "Building version: $VERSION"

# Sync version and B2 credentials into wails.json info block
node -e "
  const fs = require('fs');
  const wj = JSON.parse(fs.readFileSync('apps/desktop/wails.json', 'utf8'));
  if (wj.info) { 
    wj.info.productVersion = '$VERSION';
    if (process.env.B2_READ_KEY_ID) wj.info.b2ReadKeyId = process.env.B2_READ_KEY_ID;
    if (process.env.B2_READ_APP_KEY) wj.info.b2ReadAppKey = process.env.B2_READ_APP_KEY;
    if (process.env.B2_BUCKET_NAME) wj.info.b2BucketName = process.env.B2_BUCKET_NAME;
  }
  fs.writeFileSync('apps/desktop/wails.json', JSON.stringify(wj, null, 2) + '\n');
"

pnpm nx run desktop-backend:build -c $NX_CONFIG
pnpm nx run cli:build -c $NX_CONFIG

# Build deb and rpm packages using original binary names (mundus and mundus-cli)
cd tools/installer
export VERSION

echo "Building deb package..."
nfpm package --config nfpm.yaml --packager deb --target ../../apps/desktop/build/bin/mundus-linux-$ARCH.deb

echo "Building rpm package..."
nfpm package --config nfpm.yaml --packager rpm --target ../../apps/desktop/build/bin/mundus-linux-$ARCH.rpm

# Now rename the binaries and generate sha256 sums
cd ../../apps/desktop/build/bin

mv mundus mundus-linux-$ARCH
sha256sum mundus-linux-$ARCH > mundus-linux-$ARCH.sha256

mv mundus-cli mundus-cli-linux-$ARCH
sha256sum mundus-cli-linux-$ARCH > mundus-cli-linux-$ARCH.sha256

sha256sum mundus-linux-$ARCH.deb > mundus-linux-$ARCH.deb.sha256
sha256sum mundus-linux-$ARCH.rpm > mundus-linux-$ARCH.rpm.sha256

echo "Linux $ARCH build complete."
