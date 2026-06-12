#!/bin/bash
# Install Wails v2 CLI as a Go tool

set -e

echo "🔧 Installing Wails v2 CLI..."

# Check if Go is installed
if ! command -v go &> /dev/null; then
    echo "❌ Go is not installed. Please install Go 1.22+ from https://golang.org/dl"
    exit 1
fi

echo "✓ Go $(go version | awk '{print $3}') found"

# Install Wails CLI
go install github.com/wailsapp/wails/v2/cmd/wails@latest

# Verify installation
if command -v wails &> /dev/null; then
    echo "✅ Wails installed: $(wails version)"
else
    echo "⚠️  Wails CLI not in PATH. Make sure \$GOPATH/bin is in your \$PATH"
    echo "   Add this to your shell config (.bashrc, .zshrc, etc):"
    echo "   export PATH=\$PATH:\$(go env GOPATH)/bin"
fi
