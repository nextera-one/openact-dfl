# Reviewed presentation source inputs

`logo.svg`, `logo.png` and `logo.css` are the approved DFL Openat mark and its
shared first-party styles. `document-profile.css` is the approved Openat
Presentation Profile stylesheet. These are source assets, not page snapshots;
the builder computes their content-addressed public filenames.

`profile.json` preserves the reviewed documentation revision, declared steward,
existing owner-granted MIT documentation scope and observed logging disclosure.
The date is a documentation revision, independent of the software specification
label and the OPP record revision. Changes to those facts require a fresh review.

The source templates live in `../presentation.mjs` and `../pages.mjs`. They render
all HTML and discovery locally. No generated HTML is used as a build input.

`approved-live-files.json` is the independent accepted public file/hash inventory
from the verified logo and Presentation Profile rollouts. It is a test fixture,
not a build input. Keep it separate from generated output and review updates
against the intended approved artifact.
