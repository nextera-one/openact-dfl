#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

npm run build

publish_pkg() {
  local pkg_dir="$1"
  echo "Publishing ${pkg_dir}"
  (cd "$pkg_dir" && npm publish)
}

publish_pkg "packages/dfl-types"
publish_pkg "packages/dfl-sdk"
publish_pkg "packages/dfl-client"
publish_pkg "packages/dfl-server"
publish_pkg "packages/dfl-cli"

echo "Publish flow complete."
