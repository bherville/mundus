#!/bin/bash
set -e

echo "Building Windows AMD64 binaries..."

pnpm nx run desktop:build -c windows-amd64
pnpm nx run cli:build -c windows-amd64

cd apps/desktop/build/bin

mv mundus.exe mundus-windows-amd64.exe
sha256sum mundus-windows-amd64.exe > mundus-windows-amd64.exe.sha256

mv mundus-cli.exe mundus-cli-windows-amd64.exe
sha256sum mundus-cli-windows-amd64.exe > mundus-cli-windows-amd64.exe.sha256

echo "Building NSIS Installer..."
cd ../../../../tools/installer
makensis mundus.nsi
mv MundusSetup.exe ../../apps/desktop/build/bin/MundusSetup.exe

cd ../../apps/desktop/build/bin
sha256sum MundusSetup.exe > MundusSetup.exe.sha256

echo "Windows AMD64 build complete."
