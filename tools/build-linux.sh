#!/bin/bash
set -e

echo "Building Linux AMD64 binaries..."

pnpm nx run desktop:build -c linux-amd64
pnpm nx run cli:build -c linux-amd64

cd apps/desktop/build/bin

mv mundus mundus-linux-amd64
sha256sum mundus-linux-amd64 > mundus-linux-amd64.sha256

mv mundus-cli mundus-cli-linux-amd64
sha256sum mundus-cli-linux-amd64 > mundus-cli-linux-amd64.sha256

# Build deb and rpm packages
cd ../../../../tools/installer

# Ensure version is set, default to 1.0.0 if not
export VERSION=${VERSION:-1.0.0}

echo "Building deb package..."
nfpm package --config nfpm.yaml --packager deb --target ../../apps/desktop/build/bin/mundus-linux-amd64.deb

echo "Building rpm package..."
nfpm package --config nfpm.yaml --packager rpm --target ../../apps/desktop/build/bin/mundus-linux-amd64.rpm

cd ../../apps/desktop/build/bin
sha256sum mundus-linux-amd64.deb > mundus-linux-amd64.deb.sha256
sha256sum mundus-linux-amd64.rpm > mundus-linux-amd64.rpm.sha256

echo "Linux AMD64 build complete."
