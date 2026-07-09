#!/usr/bin/env bash
# install.sh
# Installs and configures the usage-tracker daemon and TUI CLI globally.

set -e

# Get repo root path
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== Installing Usage Tracker ==="

echo "1. Building the daemon..."
cd "$REPO_DIR/daemon"
npm install
npm run build

echo "2. Building the TUI..."
cd "$REPO_DIR/tui"
npm install
npm run build

echo "3. Linking the CLI binary globally..."
npm link

echo ""
echo "=== Installation Successful ==="
echo "You can now start the dashboard using: time-tracker"
