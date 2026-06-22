#!/bin/bash
set -e

export GOFLAGS="-buildvcs=false"

echo "Building Linux AMD64 binaries..."

# Extract version from package.json for consistent versioning
if [ -n "$APP_VERSION" ]; then
  VERSION="$APP_VERSION"
else
  VERSION=$(node -p "require('./package.json').version")
fi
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

pnpm nx run desktop:build -c linux-amd64
pnpm nx run cli:build -c linux-amd64

cd apps/desktop/build/bin

mv mundus mundus-linux-amd64
sha256sum mundus-linux-amd64 > mundus-linux-amd64.sha256

mv mundus-cli mundus-cli-linux-amd64
sha256sum mundus-cli-linux-amd64 > mundus-cli-linux-amd64.sha256

# Build deb and rpm packages
cd ../../../../tools/installer

# Use the version already extracted at the top of the script
export VERSION

echo "Building deb package..."
nfpm package --config nfpm.yaml --packager deb --target ../../apps/desktop/build/bin/mundus-linux-amd64.deb

echo "Building rpm package..."
nfpm package --config nfpm.yaml --packager rpm --target ../../apps/desktop/build/bin/mundus-linux-amd64.rpm

cd ../../apps/desktop/build/bin
sha256sum mundus-linux-amd64.deb > mundus-linux-amd64.deb.sha256
sha256sum mundus-linux-amd64.rpm > mundus-linux-amd64.rpm.sha256

echo "Linux AMD64 build complete."
