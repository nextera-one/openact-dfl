# Articles

`Article` is an executable legal unit inside a law version.

Required fields:

- `law_id`
- `article_id`
- `version` (semver)
- `article_type`
- `title`
- `content`
- `status`
- `created_tps`

Optional fields:

- `target[]`
- `conditions[]`
- `effective_tps`
- `updated_tps`
- `retired_tps`
- lineage fields (`previous_version_id`, `supersedes`, `replaced_by`)
