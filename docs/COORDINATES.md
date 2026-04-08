# DFL Coordinates

## Canonical full format

```text
dfl://L:{law_id};LV:{law_version};A:{article_id};AV:{article_version}@T:{tps}#C:{key=value;key=value}
```

## Law-only format

```text
dfl://L:{law_id};LV:{law_version}@T:{tps}
```

## Ordering rules

1. `L`
2. `LV`
3. `A` (optional)
4. `AV` (required if `A` exists)
5. `@T` (optional)
6. `#C` (optional)

## Escaping rules

Use URL percent encoding (`encodeURIComponent`) for segment values.
Reserved delimiters that must be encoded in values:

- `;`
- `=`
- `@`
- `#`
- spaces and non-ASCII as needed
