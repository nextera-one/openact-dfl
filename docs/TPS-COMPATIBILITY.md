# TPS time compatibility

These DFL helper changes are source work, not a new SDK or TPS package release.
They use the public `@nextera.one/tps-standard@0.8.0` package's `TPS` class.
The dependency remains optional so existing legacy-only consumers can operate
without installing it. Modern validation returns false and modern comparison
throws a clear dependency error when the package is absent.

## Two distinct dialects

The existing DFL `TPS.y29.M02.W01.D1.H00.m00` format retains its syntax and
component ordering (`y`, `M`, `W`, `D`, `H`, `m`). Its year and week do not have a
declared conversion to the current TPS epoch. Comparisons and lifecycle fields
must not mix this dialect with current TPS coordinates. No epoch is invented.
Legacy validation remains a syntax check; it is not a trusted-clock assertion.

Current forms represent instants with millisecond precision. Different supported
current calendars can be compared by their resulting UTC instant. No host-local
timezone is inferred.

## Accepted current inputs

- Complete hierarchical `T:<calendar>.m…c…y…m…d…h…m…s…m…` forms, in descending
  or ascending token order. All year/month/day/hour/minute/second/millisecond
  components must be explicit. Supported built-in calendar codes are `greg`,
  `tps`, `per`, `hij`, `jul`, `holo` and `chin`.
- Native TPS hierarchical forms may include the redundant `w` week. If present,
  it must agree with the day of month (1–28); week/day normalization is not used
  to repair inconsistent inputs. Native year 0 starts at the published SDK's
  epoch, `1999-08-11T07:00:00.000Z`, and its day starts at 07:00 UTC.
- Native indexed forms such as `T:tps.i0` and `T:tps.i1000.52`. Day indices are
  nonnegative safe integers. Fractional digits are limited to 18 and follow the
  public SDK's millisecond rounding, including carry to the next day; arbitrary
  decimal fractions are not described as lossless. A fraction that the public
  SDK rounds to 1 before parsing is rejected; the adapter does not repair it.
  Redundant trailing fractional zeroes are rejected, as in the current SDK's
  compact form.
- Whole-second Unix forms such as `T:unix.s1775458800`. Negative values are
  supported within JavaScript Date bounds. Fractional Unix inputs are rejected:
  the published 0.8 parser loses their fractional second, so accepting them would
  silently change the instant.
- These time forms may use an explicit unknown-location wrapper:
  `tps://unknown@T:…`, `tps://L:unknown@T:…`, `tps://-@T:…` or `tps://L:-@T:…`.

Each current input must pass strict complete-form syntax, safe-integer/range
checks and a component round-trip through the actual SDK's parse/date/render
APIs. Invalid dates, truncated/duplicate tokens and overflow normalization do
not become accepted timestamps. A driver's form is admitted only when it
round-trips; this does not independently certify every calendar algorithm.

This adapter intentionally rejects Gregorian years 00–99 because the public 0.8
Date conversion maps them into 1900–1999. It does not patch that dependency or
claim compatibility for those non-roundtripping values. It also rejects values
outside the finite JavaScript Date range (±8,640,000,000,000,000 milliseconds),
unsafe component values and time inputs longer than 512 characters.

Partial coordinates, custom calendars, timezone extensions, signatures, actor
or context overlays and other location layers are outside this time-comparison
adapter. They are rejected explicitly rather than silently stripped or treated
as authenticated evidence. The original DFL coordinate is not rewritten.

## Existing lifecycle behavior

`isEffectiveAt` uses `effective_tps`, falling back to `created_tps`, and includes
the exact effective instant. `isActiveAt` excludes the exact `retired_tps`
instant and still rejects an entity whose status is `retired`. `resolveVersionAt`
retains the existing latest-effective selection behavior. Supply all relevant
entity fields and the query using one dialect; different current calendars are
compatible, while a legacy/current mixture fails explicitly. Existing lifecycle
policy and status-selection semantics are not redesigned here.

The helpers compare supplied values; they do not establish a trusted clock,
verified event time, legal authority or permission to execute an intent.
