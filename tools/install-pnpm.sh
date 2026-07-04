#!/bin/bash
# Auto-install pnpm if not present

set -e

# Detect OS
OS=$(uname -s)

# Check if pnpm is installed
if ! command -v pnpm &> /dev/null; then
    echo "📦 pnpm not found. Installing pnpm v11.8.0..."
    
    if command -v npm &> /dev/null; then
        npm install -g pnpm@11.8.0
    elif command -v curl &> /dev/null; then
        curl -fsSL https://get.pnpm.io/install.sh | sh -
    else
        echo "❌ Could not auto-install pnpm. Please install manually: npm install -g pnpm@11.8.0"
        exit 1
    fi
    
    echo "✅ pnpm installed successfully"
fi

echo "✅ pnpm is ready"
pnpm --version
