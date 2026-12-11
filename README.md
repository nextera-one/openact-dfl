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

## Runnable intent-to-article example

[`examples/intent-article`](examples/intent-article/README.md) connects real public
AXIS admission sensors to the local DFL evaluator and signed OpenLogs records.
It shows allow, deny and missing-article outcomes with an in-memory counter.
The [documentation example](https://dfl.openat.nextera.one/examples/intent-article/)
publishes a recorded run and local reproduction instructions.

[TPS compatibility](docs/TPS-COMPATIBILITY.md) describes the bounded current
time forms and preserved legacy behavior. The library/tool packages carry their
own version0.1.3 and MIT notices; SDK behavior additionally includes bounded TPS
compatibility and evaluator helpers. No production enforcement settings change.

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

## Package preparation

The types package precedes the SDK; client, server and CLI follow the SDK. Build
and inspect each scoped artifact before publication. Package versions and legal
payloads are independent of the DFL specification version. The repository does
not provide the older publish/install shell helpers referenced in earlier docs.

## License

The authored DFL project is licensed [MIT](LICENSE), as granted by its owner.
Upstream packages retain their own licenses and notices; this grant does not
relicense dependencies. The public website’s license record is updated separately.

The reference server no longer automatically installs the unavailable legacy
`@nextera.one/openlogs` package. Its retained manual adapter guesses logging
methods and otherwise prints to the console. It is not a verified signed
OpenLogs SDK integration. The bounded intent/article example separately uses the
real pinned `@nextera.one/openlogs-sdk`; no replacement API or alias is invented.
