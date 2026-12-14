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
npm run build:website
npm run test:website
```

`build.mjs` emits the closed 25-file `website/dist` root: eight reference routes,
a documentation/license/privacy notice, a 404 document, approved local logo and
favicon assets, stylesheets, retained compatibility scripts, OPP record, legal
text, discovery files and the signed example JSON. Examples are recorded local
runs; no SDK, server code, source archive, manifest lock, private configuration
or network evaluator is exported. Every page works without JavaScript.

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

The checked-in OPP record describes the verified published presence. Building
locally does not deploy it or change that record. Future publication still
requires checking the exact reviewed artifact and canonical record over trusted
HTTPS; a source commit alone does not establish a successful deployment.

## Appearance controls

Current pages use local CSS checkbox controls: light by default, with optional
dark and reading modes. They write no browser storage and load no appearance
JavaScript. The old controller and theme files remain byte-identical compatibility
assets and are not referenced by current pages. Stylesheet links carry content
hashes.

## Reviewed presentation inputs

`presentation.mjs` renders the authored homepage metadata and documentation
notice from `presentation/profile.json` and the canonical OPP record. The dated
documentation revision is an explicit reviewed source value, independent of SDK
versions, OPP `updated_at`, the machine clock and Git checkout time. The privacy
notice preserves the reviewed access-log disclosure and unverified retention
period; the presentation review is not a full accessibility certification.

The four source assets in `presentation/` reproduce the approved Openat logo and
profile styles. Their published filenames are derived from their SHA-256 bytes.
No staging overlay, remote server, shared workspace or network request is needed
by the build.

`presentation/approved-live-files.json` is an independent acceptance fixture for
the reviewed 25-file public tree. Tests compare every output byte/hash and reject
extra files, then check links, notice scope, preserved examples and metadata. A
future approved content change must deliberately review and update that fixture;
do not regenerate it from unreviewed build output. The existing GitHub workflow
runs the complete website suite, including presentation and SEO checks.
