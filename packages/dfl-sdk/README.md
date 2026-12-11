# @nextera.one/openact-dfl-sdk

DFL SDK modules:

- parser
- serializer
- validator
- builder
- coordinate
- context
- versioning
- tps
- errors

## Package scope

The SDK combines bounded current TPS compatibility and local evaluator helpers
with parser, serializer, builder, validation, versioning and legacy TPS exports.
Each package carries its own version and MIT license; no registry version is
overwritten.

This is an ES module package. The package is checked on Node24 using native
imports and Node's ES-module `require` support; it does not introduce a separate
CommonJS build or a general browser compatibility promise.

## Time references

The optional exact `@nextera.one/tps-standard@0.8.0` dependency supplies current
calendar conversions. DFL accepts a bounded set of complete millisecond time
points, indexed native TPS and integer Unix seconds, including an explicit
unknown-location wrapper. It rejects partial points and unsupported rich
metadata rather than silently discarding them. See
[TPS compatibility](https://dfl.openat.nextera.one/coordinates/).

The old `TPS.y...` dialect remains usable without the optional package. No epoch
mapping is defined between that dialect and current instants; comparing them
throws. Omitting optional dependencies disables current-time support explicitly.

## Local policy evaluation

`evaluateArticle`, `evaluateLaw`, `summarizeLawEvaluation` and
`evaluateLawForExecution` evaluate the supplied articles and context. Execution
summaries distinguish `allow`, `deny` and `conditional`; obligations remain
conditional. The default for no applicable article is conditional, and a host
may choose `notApplicableDecision: 'deny'`.

Applications must select the exact intent-to-law/article mapping, validate
inputs, supply trusted context and enforce the result before any real effect.
`Article.target` is metadata, not an automatic selector. Evaluation does not
authenticate a caller, prove a context value or deploy an authority service.

## License

MIT; see [LICENSE](LICENSE). Upstream dependencies retain their separate terms.
