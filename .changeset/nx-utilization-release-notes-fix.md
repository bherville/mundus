---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"cli": patch
"core": patch
"tools": patch
"mundus-profiler": patch
---

Fully utilize Nx across the monorepo and fix release notes including incorrect addon notes

## Fixes
- Release notes no longer incorrectly include Mundus Profiler addon changelog entries on every release. `extract-release-notes.js` now uses `nx show projects --affected` scoped to the window between the previous release tag and HEAD, so only packages with real file changes contribute notes.

## CI Improvements
- Removed `NX_SKIP_NX_CACHE: "true"` from `build-linux` and `build-windows` jobs — this was disabling Nx caching entirely and causing full rebuilds on every pipeline.
- `test` and `build-frontend` jobs now use `nx affected` so only changed projects are tested or rebuilt on each MR.
- `build-linux` and `build-windows` jobs skip compilation on MR pipelines when neither `desktop-backend` nor `cli` is affected, saving several minutes of compile time on frontend-only or docs-only MRs.
- `binary-scanning` gracefully handles skipped builds on MRs — runs lockfile scan only when no binaries are present.
- Added `NX_BASE` / `NX_HEAD` variables to the shared `.setup_linux` template for consistent affected SHAs across all jobs.

## Nx Project Registration
- Added `project.json` to `apps/mundus-profiler` with a `lint` target and `addon` tag, giving Nx proper visibility into the addon for affected detection and task scheduling.
- Added `project.json` to `tools` with a `lint` target and `ci` tag.

## Versioning
- `mundus-profiler` is now part of the `fixed` changeset version group alongside all other packages. Its version will sync to the app version going forward, eliminating the separate `0.1.0` cadence that was the root cause of the release notes leak.
