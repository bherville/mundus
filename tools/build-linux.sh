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

echo "Linux AMD64 build complete."
