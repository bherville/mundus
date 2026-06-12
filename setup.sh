#!/bin/bash
# Mundus workspace initialization script
# This script ensures pnpm, Go, and Wails are installed and all dependencies are ready

set -e

echo "🚀 Mundus Workspace Initialization"
echo "================================="
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Get script directory
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

echo -e "${BLUE}Step 1: Ensure pnpm is installed${NC}"
if ! command -v pnpm &> /dev/null; then
    echo -e "${YELLOW}pnpm not found. Installing...${NC}"
    bash tools/install-pnpm.sh
else
    echo -e "${GREEN}✓ pnpm $(pnpm --version) found${NC}"
fi
echo ""

echo -e "${BLUE}Step 2: Ensure Go is installed${NC}"
if ! command -v go &> /dev/null; then
    echo -e "${YELLOW}Go not found. Please install Go 1.22+ from https://golang.org/dl${NC}"
    exit 1
else
    echo -e "${GREEN}✓ Go $(go version | awk '{print $3}') found${NC}"
fi
echo ""

echo -e "${BLUE}Step 3: Install Wails v2 CLI${NC}"
bash tools/install-wails.sh
echo ""

echo -e "${BLUE}Step 4: Install workspace dependencies${NC}"
pnpm install
echo -e "${GREEN}✓ Dependencies installed${NC}"
echo ""

echo -e "${GREEN}✅ Setup complete!${NC}"
echo ""
echo "Next steps:"
echo "  • View project graph:  pnpm graph"
echo "  • Start development:   pnpm dev"
echo "  • Build for release:   pnpm build"
echo ""