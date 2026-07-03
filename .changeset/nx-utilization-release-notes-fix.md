---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"cli": patch
"core": patch
"tools": patch
"mundus-profiler": patch
---

Fully utilize Nx across the monorepo, fix release notes change detection, fix OAuth credentials injection, and resolve CI build/test stability issues

## Fixes & Features
- **Google Drive OAuth Credentials**: Fixed shell quoting and Go flag parser errors by replacing space-separated `-ldflags` inside `GOFLAGS` with a dedicated `MUNDUS_LDFLAGS` environment variable in `tools/build-linux.sh` and `tools/build-windows.sh`. Updated `apps/cli/project.json` and `apps/desktop/project.json` to explicitly pass `-ldflags "$MUNDUS_LDFLAGS"`, ensuring `gdriveClientID` and `gdriveClientSecret` are cleanly injected at build time without Go compiler flag parsing failures.
- **Release Notes Change Detection**: Release notes no longer incorrectly include Mundus Profiler addon changelog entries when untouched. `extract-release-notes.js` now uses `nx show projects --affected` scoped between the previous release tag and HEAD, ensuring only packages with real file changes contribute notes.

## CI & Nx Improvements
- **Nx Dependency Graph & Implicit Dependencies**: Added `"core"` to `implicitDependencies` in `apps/cli/project.json`, `apps/desktop/project.json`, and `apps/mundus-profiler/project.json`. Now when `libs/core` is modified, Nx automatically marks dependent applications as affected for testing and building.
- **Affected Go Test Reporting**: Updated `after_script` in the CI `test` job to check `nx show projects --affected` and only execute `gotestsum` on affected Go packages. This eliminates redundant repository-wide test runs and prevents fatal Go compiler errors on missing `frontend/dist` when `desktop-backend` is unaffected.
- **Merge Request SHA Resolution**: Fixed `NX_BASE` resolution in CI by setting `GIT_DEPTH: "0"` in `.setup_linux` and exporting `NX_BASE="${CI_MERGE_REQUEST_DIFF_BASE_SHA:-HEAD~1}"` in `before_script`.
- **MR Build Optimization**: `build-frontend`, `build-linux`, and `build-windows` jobs now dynamically skip execution on MR pipelines when their respective projects are not affected by the changes, saving significant CI time.
- **Binary Scanning**: `binary-scanning` gracefully handles skipped builds on MRs by running lockfile scans only when binaries are not present.

## Nx Project Registration & Versioning
- **Project Registration**: Added `project.json` to `apps/mundus-profiler` and `tools` with lint targets and tags, giving Nx full visibility into all monorepo workspaces.
- **Unified Versioning**: `mundus-profiler` is now included in the `fixed` changeset version group alongside all other packages, keeping its version synchronized with the app.
