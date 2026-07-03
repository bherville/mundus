#!/bin/bash
set -e

VERSION="${APP_VERSION:-$(bash tools/resolve-version.sh)}"
export VERSION

echo "Packaging Windows AMD64 distribution binaries..."
cd apps/desktop/build/bin

mv -f mundus.exe mundus-windows-amd64.exe
sha256sum mundus-windows-amd64.exe > mundus-windows-amd64.exe.sha256

mv -f mundus-cli.exe mundus-cli-windows-amd64.exe
sha256sum mundus-cli-windows-amd64.exe > mundus-cli-windows-amd64.exe.sha256

echo "Building NSIS Installer..."
cd ../../../../tools/installer
makensis -DVERSION=$VERSION mundus.nsi
mv -f MundusSetup.exe ../../apps/desktop/build/bin/MundusSetup.exe

cd ../../apps/desktop/build/bin
sha256sum MundusSetup.exe > MundusSetup.exe.sha256

echo "Packaging Windows AMD64 complete."
