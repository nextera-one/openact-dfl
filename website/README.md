# DFL documentation presence

Canonical host: https://dfl.openat.nextera.one/ · canonical OPP record: `opp.json`.

This authored static site explains existing OpenAct DFL laws, articles,
coordinates and condition evaluation. It changes no SDK, package version, law
server or application admission policy. The older CDN landing app is retained
as source history and is not included in this artifact.

Use Node 24 for the source-example check, which uses Node's built-in TypeScript
type stripping on temporary source copies. No install or external dependencies
are needed. No service, DNS, provider or npm publication is started.

```sh
node website/probe-examples.mjs --write  # only when updating the documented examples
node website/build.mjs
node --test website/site.test.mjs
```

`build.mjs` emits only the closed 14-file `website/dist` root: seven HTML routes,
a 404 document, one stylesheet, the small theme script, OPP record, robots,
sitemap and llms discovery text. The examples are precomputed from the existing
source; no SDK, server code, source archive, manifest lock, private configuration
or network evaluator is exported. Every page works without JavaScript. The only
script switches the local color theme and stores that preference on this host.

The reviewed specification label is `DFL-1.0.0`; five source packages declare
`0.1.2`, independently of root workspace metadata. There is no umbrella release
or new SDK publication. Repository/package/documentation license evidence was
absent, so OPP `payload.license` is null and the site assigns no new grant.

The checked-in final OPP record is prepared for publication. Root deployment
must first verify this host and its exact record over trusted HTTPS before the
Open@Nextera index or brand advertises it as published. Source commits alone do
not satisfy that deployment gate.
