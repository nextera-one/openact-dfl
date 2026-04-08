# Context

Context is a key-value map attached to coordinates as `#C:`.

Example:

```text
#C:actor=user.finance_admin;amount=900;channel=mobile
```

Rules:

- Keys are sorted lexicographically for canonical serialization.
- Values are encoded using URL percent encoding.
- Context should be treated as untrusted input on the client side.
