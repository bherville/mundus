#!/bin/bash
set -e

ARCH="${ARCH:-$(dpkg --print-architecture)}"
VERSION="${APP_VERSION:-$(bash tools/resolve-version.sh)}"
export VERSION

echo "Packaging Linux $ARCH distribution binaries..."
cd tools/installer

echo "Building deb package..."
nfpm package --config nfpm.yaml --packager deb --target ../../apps/desktop/build/bin/mundus-linux-$ARCH.deb

echo "Building rpm package..."
nfpm package --config nfpm.yaml --packager rpm --target ../../apps/desktop/build/bin/mundus-linux-$ARCH.rpm

cd ../../apps/desktop/build/bin
mv -f mundus mundus-linux-$ARCH
sha256sum mundus-linux-$ARCH > mundus-linux-$ARCH.sha256

mv -f mundus-cli mundus-cli-linux-$ARCH
sha256sum mundus-cli-linux-$ARCH > mundus-cli-linux-$ARCH.sha256

sha256sum mundus-linux-$ARCH.deb > mundus-linux-$ARCH.deb.sha256
sha256sum mundus-linux-$ARCH.rpm > mundus-linux-$ARCH.rpm.sha256

echo "Packaging Linux $ARCH complete."
