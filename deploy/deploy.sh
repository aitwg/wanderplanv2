#!/usr/bin/env bash
set -euo pipefail

# Native VPS build & deploy script for WanderPlan
# Usage: ./deploy/deploy.sh

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEPLOY_DIR="${DEPLOY_DIR:-/var/www/wanderplan}"

cd "$PROJECT_DIR"

if [ ! -f ".env" ]; then
  echo "Error: .env file not found in $PROJECT_DIR"
  echo "Copy .env.example to .env and fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
  exit 1
fi

echo "==> Installing dependencies..."
npm ci

echo "==> Building production bundle..."
npm run build

echo "==> Syncing dist/ to $DEPLOY_DIR..."
sudo mkdir -p "$DEPLOY_DIR"
if command -v rsync >/dev/null 2>&1; then
  sudo rsync -av --delete "$PROJECT_DIR/dist/" "$DEPLOY_DIR/"
else
  sudo rm -rf "${DEPLOY_DIR:?}"/*
  sudo cp -r "$PROJECT_DIR/dist/." "$DEPLOY_DIR/"
fi

echo "==> Testing and reloading OpenResty / Nginx..."
if command -v openresty >/dev/null 2>&1; then
  sudo openresty -t
  sudo systemctl reload openresty
elif command -v nginx >/dev/null 2>&1; then
  sudo nginx -t
  sudo systemctl reload nginx
else
  echo "Warning: Neither openresty nor nginx found in PATH; skipping reload."
fi

echo "Deployment complete!"
