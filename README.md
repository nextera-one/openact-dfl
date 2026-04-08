# OpenAct DFL Monorepo

This repository is split into separate projects:

- `packages/dfl-types` → `@nextera.one/openact-dfl-types`
- `packages/dfl-sdk` → `@nextera.one/openact-dfl-sdk`
- `packages/dfl-client` → `@nextera.one/openact-dfl-client`
- `packages/dfl-server` → `@nextera.one/openact-dfl-server`
- `packages/dfl-cli` → `@nextera.one/openact-dfl-cli`
- `apps/landing` → `@nextera.one/openact-dfl-landing` (Quasar CDN landing page)

## Quick Start

```bash
npm install
npm run build
npm run dev:server
npm run dev:landing
```

## Publish & Install

```bash
./scripts/publish-all.sh
./scripts/install-published.sh 0.1.2
```
