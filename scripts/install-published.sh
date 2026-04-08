#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-0.1.0}"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

npm install "@nextera.one/openact-dfl-types@${VERSION}" --workspace @nextera.one/openact-dfl-sdk
npm install "@nextera.one/openact-dfl-sdk@${VERSION}" --workspace @nextera.one/openact-dfl-client
npm install "@nextera.one/openact-dfl-sdk@${VERSION}" --workspace @nextera.one/openact-dfl-server
npm install "@nextera.one/openact-dfl-sdk@${VERSION}" --workspace @nextera.one/openact-dfl-cli

echo "Installed published dependencies at version ${VERSION}."
