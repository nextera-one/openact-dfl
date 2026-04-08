# Lifecycle

## Allowed status transitions

- `draft -> review`
- `review -> approved | draft`
- `approved -> active | review`
- `active -> suspended | deprecated`
- `suspended -> active | deprecated`
- `deprecated -> retired`

`retired` is terminal in the default path.
