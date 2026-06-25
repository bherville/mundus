---
"mundus": patch
---

Fix release tag and embedded binary version being out of sync.

The `release` CI job was running `pnpm changeset version` on top of the
`package.json` artifact already bumped by `determine-version`, causing a
second version increment (e.g. `0.23.24 → 0.23.25`) while the binaries
were built with the first bump (`0.23.24`). This caused the About view to
display the wrong version and broke auto-update, which compared the
embedded binary version against the release tag and always found a
mismatch.

The release job now pins `COMMIT_VERSION` and `FINAL_APP_VERSION` to the
`APP_VERSION` dotenv injected by `determine-version` — the version the
binaries were actually built with — so the tag, the About view, and the
update checker all agree.
