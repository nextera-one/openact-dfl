# OpenAct DFL Monorepo

DFL — Digital Fabric Law gives application laws and articles versioned
`dfl://` references. A consuming application maps intents to articles, supplies
context and enforces the evaluator's decision.

Documentation: **https://dfl.openat.nextera.one/** ·
[OPP project record](https://dfl.openat.nextera.one/opp.json).
The authored presence in [`website/`](website/README.md) publishes documentation
only; it does not deploy a registry, law server or enforcement policy.

## Current maintenance scope

Retain the practical policy DSL parser/evaluator and its existing types, client, server and CLI contracts as an experiment driven by application rules.

The separate universal-law or digital-constitution product direction is retired. Additional policy-platform expansion needs a concrete application workflow. A configured evaluator applies application rules; it does not create external authority.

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
