# DFL documentation presence

Canonical host: https://dfl.openat.nextera.one/ · canonical OPP record: `opp.json`.

This authored static site explains OpenAct DFL laws, articles, coordinates and
condition evaluation, with a runnable local AXIS/DFL/OpenLogs example and its
signed public output. The current source includes bounded TPS time compatibility;
no package version, law server or deployed application admission policy changes.
The older CDN landing app is retained
as source history and is not included in this artifact.

Use Node 24 for the source-example check, which uses Node's built-in TypeScript
type stripping on temporary source copies. No install or external dependencies
are needed. No service, DNS, provider or npm publication is started.

```sh
node website/probe-examples.mjs --write  # only when updating the documented examples
node website/build.mjs
node --test website/site.test.mjs
```

`build.mjs` emits only the closed static `website/dist` root: eight HTML routes,
a 404 document, site and reading stylesheets, the shared appearance controller and retained compatibility script, OPP record, robots,
sitemap and llms discovery text, plus the signed example JSON. Examples are
recorded local runs; no SDK, server code, source archive, manifest lock, private configuration
or network evaluator is exported. Every page works without JavaScript. The appearance controller switches local color and reading preferences on this host.

The checked-in `intent-example.json` is the exact public output of the executable
example under `examples/intent-article`. Follow that directory's README to install
its exact dependencies, build the sibling DFL source, run its tests and verify
the signed output against the explicitly selected run public key. Regenerate the
snapshot only after those checks pass; never include private signing keys.

The reviewed specification label is `DFL-1.0.0`; the five prepared library/tool
packages each declare `0.1.3`, independently of an umbrella release. The owner grants
MIT for the authored DFL project; `LICENSE-MIT.txt` reproduces the reviewed
repository license verbatim and OPP `payload.license` is `MIT`. Dependency terms
remain separate; no package publication is inferred from this metadata update.

The checked-in final OPP record is prepared for publication. Root deployment
must first verify this host and its exact record over trusted HTTPS before the
Open@Nextera index or brand advertises it as published. Source commits alone do
not satisfy that deployment gate.

## Appearance controls

All current pages use the shared self-hosted Openat controller: light by default, explicit dark mode, and a local reading preference. The appearance choice stays on this origin; no tracking or external request is added. Core documentation remains readable without JavaScript. Mutable stylesheet/controller links carry content hashes.
