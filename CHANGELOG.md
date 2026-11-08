## 0.53.3

## 0.53.2

## 0.53.1

## 0.53.0

### Patch Changes

- ca7cce1: Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

## 0.51.1

## 0.51.0

## 0.50.1

## 0.50.0

## 0.49.0

### Minor Changes

- 3ed0f7b: Implement social account recovery via Resend transactional emails & 6-digit OTP, portable recovery keys (`mundus-key-v1:...`), automatic SavedVariables backup identity embedding, and 365-day handle dormancy reclamation.

## 0.48.1

## 0.48.0

## 0.47.4

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.1

## 0.46.0

## 0.45.1

## 0.45.0

## 0.44.1

## 0.44.0

## 0.43.2

## 0.43.1

## 0.43.0

## 0.42.2

## 0.42.1

### Patch Changes

- 0c0db93: Fix silent desktop launch crashes caused by concurrent config and manager access.

## 0.42.0

## 0.41.0

## 0.40.0

### Minor Changes

- fdd50e0: feat(privacy): add privacy settings page and onboarding wizard step with outside service opt-outs (#63)

## 0.39.2

## 0.39.1

## 0.39.0

## 0.38.1

## 0.38.0

## 0.37.0

## 0.36.3

## 0.36.2

### Patch Changes

- Version bump

## 0.36.1

## 0.36.0

## 0.35.0

## 0.34.0

## 0.33.7

## 0.33.6

## 0.33.5

### Patch Changes

- 014ffa7: Create and deploy a new Cloudflare Pages website under `apps/web` hosted at `https://mundus.bherville.com`. This website serves as the landing and download page for the Mundus Elder Scrolls Online addon manager, styling it to match the Mundus Addons registry interface.

## 0.33.4

## 0.33.3

## 0.33.2

### Patch Changes

- 5781f83: fix(ci): target `/releases` path prefix when purging Cloudflare CDN cache

  When `cloudflare-cache-purge` ran during the release pipeline, it constructed purge URLs using `MUNDUS_CDN_URL` (`https://mundus.bherville.com`) without appending the `/releases` path prefix. As a result, Cloudflare CDN kept serving older cached release binaries (such as `MundusSetup.exe`), which caused checksum verification failures during app upgrades. This fix ensures purge URLs correctly target the `/releases` subdirectory or utilize `MUNDUS_RELEASES_URL` when provided.

  Additionally, because Cloudflare caches large executable binaries (such as `MundusSetup.exe`) using Slice / Range requests, individual URL purging does not invalidate chunked range sub-keys. The purge script now executes a prefix purge (`prefixes: ["https://mundus.bherville.com/releases/"]`) before batch file purging to ensure all chunked and range variations are cleared from edge nodes.

## 0.33.1

### Patch Changes

- 5781f83: fix(ci): target `/releases` path prefix when purging Cloudflare CDN cache

  When `cloudflare-cache-purge` ran during the release pipeline, it constructed purge URLs using `MUNDUS_CDN_URL` (`https://mundus.bherville.com`) without appending the `/releases` path prefix. As a result, Cloudflare CDN kept serving older cached release binaries (such as `MundusSetup.exe`), which caused checksum verification failures during app upgrades. This fix ensures purge URLs correctly target the `/releases` subdirectory or utilize `MUNDUS_RELEASES_URL` when provided.

## 0.33.0

## 0.32.4

## 0.32.3

## 0.32.2

## 0.32.1

## 0.32.0

## 0.31.2

## 0.31.1

## 0.31.0

## 0.30.5

## 0.30.4

### Patch Changes

- c721e93: Fix Google OAuth
- c721e93: Fully utilize Nx across the monorepo, fix release notes change detection, fix OAuth credentials injection, and resolve CI build/test stability issues

  ## Fixes & Features
  - **Google Drive OAuth Credentials**: Fixed shell quoting and Go flag parser errors by replacing space-separated `-ldflags` inside `GOFLAGS` with a dedicated `MUNDUS_LDFLAGS` environment variable in `tools/build-linux.sh` and `tools/build-windows.sh`. Updated `apps/cli/project.json` and `apps/desktop/project.json` to explicitly pass `-ldflags "$MUNDUS_LDFLAGS"`, ensuring `gdriveClientID` and `gdriveClientSecret` are cleanly injected at build time without Go compiler flag parsing failures.
  - **Release Notes Change Detection**: Release notes no longer incorrectly include Mundus Profiler addon changelog entries when untouched. `extract-release-notes.js` now uses `nx show projects --affected` scoped between the previous release tag and HEAD, ensuring only packages with real file changes contribute notes.

  ## CI & Nx Improvements
  - **Workspace & Target Defaults**: Corrected `workspaceLayout.libsDir` to `"libs"` in `nx.json` and added caching target defaults for `"package"`. Fixed broken scripts in root `package.json` (such as `build:windows`) to cleanly map to multi-project Nx target invocations.
  - **Standardized Tagging Taxonomy**: Implemented a 4-axis tagging taxonomy (`scope:*`, `type:*`, `platform:*`, `language:*`) across all workspace projects (`core`, `cli`, `desktop-backend`, `desktop-frontend`, `mundus-profiler`, `tools`). This enables granular target execution and dependency boundary enforcement.
  - **App Packaging Architecture**: Refactored `tools/build-linux.sh` and `tools/build-windows.sh` into thin orchestrators that invoke new Nx `package` targets on `desktop-backend`. Linux deb/rpm and Windows NSIS installers with SHA256 checksums are now built inside the Nx dependency graph with full caching.
  - **Addon Packaging Pipeline & Dedicated Stage**: Updated `tools/build-addon-zips.go` with `-addon` flag support and added `build` and `package` targets to `mundus-profiler`. Created a dedicated `addons` stage in `.gitlab-ci.yml` running `build-addons` (`pnpm exec nx run-many -t package --projects=tag:type:addon`) before main app builds. Packaged addon `.zip` archives and validated files are passed directly to `build-linux`, `build-windows`, and `release` as GitLab CI artifacts, streamlining release operations and enabling parallelized compilation of future addons.
  - **Nx Dependency Graph & Implicit Dependencies**: Added `"core"` to `implicitDependencies` in `apps/cli/project.json`, `apps/desktop/project.json`, and `apps/mundus-profiler/project.json`. Now when `libs/core` is modified, Nx automatically marks dependent applications as affected for testing and building.
  - **Affected Go Test Reporting**: Updated `after_script` in the CI `test` job to check `nx show projects --affected` and only execute `gotestsum` on affected Go packages. This eliminates redundant repository-wide test runs and prevents fatal Go compiler errors on missing `frontend/dist` when `desktop-backend` is unaffected.
  - **Merge Request SHA Resolution**: Fixed `NX_BASE` resolution in CI by setting `GIT_DEPTH: "0"` in `.setup_linux` and exporting `NX_BASE="${CI_MERGE_REQUEST_DIFF_BASE_SHA:-HEAD~1}"` in `before_script`.
  - **MR Build Optimization**: Replaced hardcoded project greps in `build-frontend`, `build-linux`, and `build-windows` jobs with dynamic tag queries (`--projects=tag:language:ts` and `--projects=tag:language:go`), allowing CI to automatically scale as new projects are added.
  - **CI Caching Optimization**: Separated static dependency stores (`.pnpm-store` and `.go/pkg/mod`) from dynamic build artifacts in `.gitlab-ci.yml`. Added a dedicated branch-keyed cache (`nx-build-cache-$CI_COMMIT_REF_SLUG`) with fallbacks to `main` for `.nx/cache` and `.go/cache`, enabling instantaneous build/test cache hits across CI runners and pipelines using the remote Oracle Cloud bucket adapter.
  - **Incremental Linting Job**: Added a `lint` job to the `test` stage in `.gitlab-ci.yml` invoking `pnpm exec nx affected -t lint`, catching code style and compiler warnings (`go vet`, `eslint`, addon manifest rules) on affected projects before heavy downstream jobs execute.
  - **Binary Scanning**: `binary-scanning` gracefully handles skipped builds on MRs by running lockfile scans only when binaries are not present.

  ## Nx Project Registration & Versioning
  - **Project Registration**: Added `project.json` to `apps/mundus-profiler` and `tools` with lint targets and tags, giving Nx full visibility into all monorepo workspaces. Updated `tools/copy-addons-to-embed.js` and `tools/build-addon-zips.go` to strip `project.json` and `tsconfig.json` (in addition to `package.json`), preventing Nx project graph collisions when addons are copied to `libs/core/provider/mundus/embed_addons/` during CI builds.
  - **Unified Versioning**: `mundus-profiler` is now included in the `fixed` changeset version group alongside all other packages, keeping its version synchronized with the app.

## 0.30.3

### Patch Changes

- 810d0dd: Google Auth Fix

  ## Fixes
  - The application now correctly gets the Google Drive Client ID and Client Secret from environment variables.

  ## Claen Up
  - Removed unneeded local files

## 0.30.2

## 0.30.1

## 0.30.0

### Minor Changes

- f3a1d4f: ### Minor Changes

  - **Backend**: Exposed a list of available addon providers (ESOUI, Mundus) to the UI. Repurposed `active_backend` configuration as the default provider backend (defaulting to ESOUI). Refactored `AddonProvider`, `AddonManager`, and `CatalogCache` signatures to accept a strongly-typed `domain.ProviderInfo` object instead of a raw provider ID string.
  - **Frontend**: Added a provider selector dropdown to the "Browse Addons" page. The selected provider updates the categories and search/catalog queries dynamically, allowing the user to search either ESOUI or internal Mundus catalogs specifically. Updated frontend state and components (e.g. `addonStore.ts` and `DependencyConfirmModal.tsx`) to pass the new `domain.ProviderInfo` objects.

## 0.29.2

### Patch Changes

- 7b932bd: ### Patch Changes

  - **Backend**: Added a `ProviderName` field to addon metadata to track the origin of the addon (e.g. "esoui", "mundus").
  - **Frontend**: Updated `AddonDetailsModal` and `AddonCard` to conditionally render external ESOUI links only when the addon is provided by ESOUI. This prevents broken links and confusing UI for internal addons like `mundus:profiler`.

## 0.29.1

## 0.29.0

## 0.28.5

## 0.28.4

## 0.28.3

## 0.28.2

## 0.28.1

## 0.28.0

### Patch Changes

- 230a079: Release Change Log

  ## Changes

  ### Release Notes
  - Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.

## 0.26.6

## 0.26.4

## 0.26.2

## 0.26.0

## 0.25.0

### Minor Changes

- afd5a3c: Enhanced dependency handling for Mundus ESO Addon Manager:
  - Fixed backend dependency detection in `store.go` to distinguish between top-level installed addon folders and nested/bundled subfolders. Satisfied top-level dependencies are now retained in the metadata instead of being completely filtered out, which fixes the broken dependency graph relationships.
  - Implemented `GetAddonDetails` in the backend (`manager.go` and `app.go`) to download addon zip archives and extract/parse manifest files directly in memory without extracting them to disk.
  - Created `DependencyConfirmModal` React component using HeadlessUI to display missing and satisfied dependencies before installing.
  - Integrated the dependency check and confirmation dialog flow into both catalog search result installations and direct URL/ID installations in `DownloadsView.tsx`.

### Patch Changes

- 2b65eac: Added a system-wide Catalog Cache wrapper around the addon provider backend.
  - Introduced `GetCatalog()` method to the `AddonProvider` interface.
  - Implemented `GetCatalog()` on all provider implementations (ESOUI, Mundus, Composite).
  - Created a generic `CatalogCache` decorator provider that caches the full catalog in memory based on a configurable TTL.
  - Added a `catalog_cache_ttl` configuration parameter (defaulting to 1 hour/3600 seconds) in `store.Config`.
  - Wrapped the composite provider with `CatalogCache` in the desktop application initialization in `app.go`.
- ad65fa2: Added clickable dependency lists in the UI:
  - Converted "Depends On" and "Required By" addon lists within the `AddonCard` dependency visualization into interactive, clickable buttons.
  - Clicking a dependency resolves it: if it is already installed, it instantly opens the `AddonDetailsModal`. If it is not installed, it queries the ESOUI catalog to resolve the ID, fetches the details, and shows them inside the `AddonDetailsModal`, using `toast.promise` to provide smooth loading and error states.

  Fixed external links in Addon Details Modal:
  - Corrected the construction of `url` and `changelog_url` in the ESOUI provider backend (`models.go`) to prevent malformed URLs (e.g. `.htmll#changelog`).
  - Added frontend fallback URLs in `AddonDetailsModal` and `AddonCard` for older/unmanaged addon metadata where backend links might not be present.
  - Updated `ReactMarkdown` link rendering to intercept and open external links using Wails' `openBrowserURL` instead of having them do nothing inside the embedded webview.

- a656700: Added an "Update Metadata" option to the My Addons page hamburger menu:
  - Integrated a new backend `TypeUpdateMetadata` task into the task queue manager.
  - Implemented `UpdateAllMetadata(ctx, progress)` in the manager to run via the background queue, enabling cancellation and logging of progress.
  - Exposed `QueueUpdateMetadata` to trigger the background task from the Wails frontend.
  - Added frontend store action `updateAllMetadata` to queue the task.
  - Added an "Update Metadata" menu item in `InstalledView`'s action dropdown that queues the metadata task and displays success/error feedback.

## 0.23.28

### Patch Changes

- 940db69: UI Enhancements

  ## Changes
  - The ExternalLink to open the providers Addon page is now shown as `View on ESOUI` in the AddonDetails.
  - The mod [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) has been added to [libs/core/go.mod](./libs/core/go.mod).
  - The API URLs used by the ESOUI provider are no longer hardcoded in multiple places.
  - The URLs the UI uses to direct the user to the addon main and change log pages are no longer hardcoded and instead come from the backend.

  ## Removals
  - Removed the redundent `Last Updated...` field in the AddonDetails since its already in the header section.
  - Removed the [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) mod from the [lib/core/go.mod](./lib/core/go.mod) file as its not required in core.

## 0.23.27

### Patch Changes

- d8dfcae: Fix release tag and embedded binary version being out of sync.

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

## 0.23.25

### Patch Changes

- 7cb0e46: Fix binaries shipping one version behind the release tag. The CI build jobs
  silently fell back to the pre-bump `package.json` version whenever the
  `determine-version` dotenv artifact was missing. Builds now resolve the
  effective release version via `tools/resolve-version.sh`, which applies any
  pending changesets (without mutating the working tree) so the embedded
  `wails.json` `productVersion` matches the version the release job tags.

## 0.23.23

### Patch Changes

- 77ad317: Fix the desktop binary embedding a stale application version. The Nx `build`
  target for `apps/desktop` overrode its `inputs` with a `.go`-only set, so a
  version bump that only touched `wails.json` did not invalidate the Nx cache.
  The cached binary kept the old embedded `wails.json`, so `GetVersion()` (used
  by both the About view and the app update-detection comparison) and the Windows
  file-details resource reported the previous version.

  - Add `wails.json`, `build/windows/info.json`, and the `APP_VERSION` env var to
    the desktop `build` Nx `inputs` so a version change busts the cache.
  - Export `APP_VERSION` in `build-linux.sh`/`build-windows.sh` so local builds
    also invalidate the cache.
  - Sync the CLI `versioninfo.json` `FixedFileInfo` (not just `StringFileInfo`)
    in CI, and correct the stale committed `FixedFileInfo` patch number, so the
    Windows binary "File version" details match the release version.

## 0.23.21

### Patch Changes

- e7f5633: Fix CI pipeline build jobs not inheriting the correct version from `determine-version`, causing binaries to be baked with the previous version number.

## 0.23.19

### Patch Changes

- 3e3d144: Fix CI release pipeline

## 0.23.17

### Patch Changes

- 104c0ef: Final Versioning Fix

## 0.23.15

### Patch Changes

- 02f4cad: Binary Versioning Fix

  ## Fixes
  - Target the Workspace: I have updated all the version queries to explicitly read from apps/desktop/package.json instead of the root.
  - Nuke the Cache: I added NX_SKIP_NX_CACHE: "true" to your build jobs. This guarantees that when Wails compiles the Go binary and triggers your frontend build, Nx won't sneakily serve up a cached UI bundle that still has the old version hardcoded into it.

## 0.23.13

### Patch Changes

- 831a530: Fixed Versioning

  ## Fixes
  - Version Synchronization: I added a custom Node.js script into the determine-version job that explicitly injects the newly calculated APP_VERSION into wails.json, apps/cli/versioninfo.json, and apps/desktop/frontend/package.json.
  - Artifact Chaining: I updated the artifacts:paths in determine-version to include these modified configuration files, ensuring that the build jobs receive the new versions before they begin the compilation process.
  - Dependency Gating: I added needs: - job: determine-version to the build jobs, forcing them to wait for the version bump and config sync to finish before starting their work, preventing race conditions.
  - Release Loop Prevention: I updated the release job to include the same sync logic, ensuring that when the CI bot commits the version bump back to the repository, those non-JS files are also correctly updated and committed, preventing future desyncs.

## 0.23.11

### Patch Changes

- 560e808: Fixed Versioning

  ## Changes
  - The last updated date is now presented in the header of the AddonDetailsModal slide out panel
  - The `Tasks` card in the sidebar is now expanded by default

  ## Fixes
  - Fixed issue in build pipeline causing the releases to get incorrectly versioned

## 0.23.9

### Patch Changes

- 675d495: Add security scanning stage to CI pipeline

  ## New Features

  Introduces a dedicated `security` stage to the GitLab CI pipeline that runs on all merge requests and pushes to `main`. All tools are open-source and free-tier compatible — no GitLab managed templates are used.

  - **sast**: static analysis via `gosec` (Go) and `semgrep` (TypeScript/React)
  - **dependency-scanning**: vulnerability checks via `govulncheck` (Go) and `pnpm audit` (Node)
  - **secret-detection**: leaked credential scanning across git history via `gitleaks`
  - **license-check**: dependency license validation via `go-licenses` (Go) and `license-checker` (Node)
  - **binary-scanning**: post-build OSV scan against lockfiles and compiled Go binaries via `osv-scanner`

- 17c2f2d: Resolved frontend and windows build failures

  ## Fixes
  - frontend: replaced removed `Gitlab` icon from `lucide-react` with `SiGitlab`
    from `@icons-pack/react-simple-icons`. Lucide removed all brand icons
    in v1.0+, which was causing Rollup to fail during the frontend build.
  - backend: added missing `goversioninfo` dependency to `go.mod` to resolve
    the Windows resource generation failure during the Docker build.

- 153f6e7: Fixed Binary Scanner

  ## Fixes
  - The `binary-scanning` job now scans the correct package lock and binary files.

## 0.23.7

### Patch Changes

- 35783ca: Added Last Updated Version

  ## New Features
  - The UI will now show the last date an Addon was updated in the main AddonCards and AddonDetails screens

## 0.23.6

### Patch Changes

- d685782: Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  ## Added
  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

  ## Fixed
  - **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed

## 0.23.5

### Patch Changes

- d685782: Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

## 0.23.4

### Patch Changes

- b021574: Fixed Tests Command

## 0.23.3

### Patch Changes

- 4251c28: Added Automatic Test Plan Publishing

## 0.23.2

### Patch Changes

- 943c750: Testing release pipeline

## 0.23.1

### Patch Changes

- 42f47ce: Fixed Build Flow

## 0.23.0

### Minor Changes

- 858c628: ### ✨ Feature: Migrated Release Pipeline to Changesets

  We have completely overhauled our release notes and versioning pipeline, migrating away from `semantic-release` to **Changesets**.

  **Why the change?**
  Previously, our release notes were automatically generated directly from developer commit messages. While this provided technical accuracy, it resulted in "ugly", jargon-heavy changelogs that failed to tell the story of what a feature actually accomplishes for the end-user.

  By migrating to Changesets, we have decoupled our git commit history from our release notes. Developers are now prompted to write human-readable, detailed summaries (like this one!) whenever a feature is completed, which are then compiled into the final `CHANGELOG.md`.

  **Pipeline Improvements:**
  - Refactored `.gitlab-ci.yml` to support a two-stage release flow: consuming changesets via an automated Version Bump, and then publishing the release natively with the GitLab CLI.
  - Rewrote the B2 binary upload script (`tools/b2-upload.js`) to operate independently of semantic-release plugins.
  - Implemented a Husky `pre-push` hook that explicitly requires developers to document their changes with a changeset before pushing code to the remote repository.

  ### 🐛 Bug Fix: Universal Search `is:lib` Helper
  - Fixed an issue where the `is:lib` (and `is:dependency`) universal search filter was failing to trigger due to trailing whitespaces in the search input query.
  - Added the `is:lib` syntax to the `AutocompleteSearch` dropdown and the Advanced Search help popover so users are aware of the filter's existence.

  ### 🐛 Bug Fix: Manual ESOUI URL Extraction
  - Resolved an issue in the Linking Wizard that caused manual installations to fail with the error: _"Could not find addon ID in the URL."_
  - The wizard now uses robust regex extraction logic, allowing you to manually link or install addons using standard ESOUI URLs (containing `infoXXXX`), ID-parameterized URLs (`id=XXXX`), or just the raw numerical ID.

### Patch Changes

- 2280a18: ### 🐛 Bug Fix: Ampere Build Support
- b423e50: ### 🐛 Bug Fix: Ampere golang Build Stability issue

## 0.22.0 (2026-06-22)

- Merge branch '21-parallel-builds' into 'main' ([1781450](https://gitlab.com/bherville/mundus/commit/1781450))
- feat(ci): restore parallel linux and windows builds ([715a32a](https://gitlab.com/bherville/mundus/commit/715a32a))

## 0.21.0 (2026-06-22)

- Merge branch '28-enhance-logging' into 'main' ([b919d81](https://gitlab.com/bherville/mundus/commit/b919d81)), closes [#28](https://gitlab.com/bherville/mundus/issues/28)
- feat: implement comprehensive logging across core packages ([bedb6b7](https://gitlab.com/bherville/mundus/commit/bedb6b7))
- feat: migrate configuration to Viper, unify storage to AppData, and add auto-migration ([28a1943](https://gitlab.com/bherville/mundus/commit/28a1943))

## 0.20.0 (2026-06-22)

- Merge branch '22-addon-dependency-tracking' into 'main' ([e1af883](https://gitlab.com/bherville/mundus/commit/e1af883))
- Merge branch 'main' into 22-addon-dependency-tracking ([fc3c2f8](https://gitlab.com/bherville/mundus/commit/fc3c2f8))
- fix: allow empty depends query to show all dependencies ([a7314f1](https://gitlab.com/bherville/mundus/commit/a7314f1))
- fix: handle falsy dependencies in render loop ([36eb94a](https://gitlab.com/bherville/mundus/commit/36eb94a))
- fix: handle falsy dependencies to prevent UI crash ([86ccf60](https://gitlab.com/bherville/mundus/commit/86ccf60))
- fix: make info icon clickable popover ([2849812](https://gitlab.com/bherville/mundus/commit/2849812))
- fix: parse manifest for dependencies on managed addons ([b8eb2c0](https://gitlab.com/bherville/mundus/commit/b8eb2c0))
- fix: remove leftover ErrorBoundary wrapper from InstalledView ([11a2ea8](https://gitlab.com/bherville/mundus/commit/11a2ea8))
- fix: resolve React hooks ordering violation in AdvancedSettings ([1916d57](https://gitlab.com/bherville/mundus/commit/1916d57))
- fix: resolve React hooks ordering violation in InstalledView ([5cb66af](https://gitlab.com/bherville/mundus/commit/5cb66af)), closes [#310](https://gitlab.com/bherville/mundus/issues/310)
- fix: use OnBeforeClose instead of OnShutdown to accurately capture window bounds ([462c079](https://gitlab.com/bherville/mundus/commit/462c079))
- feat: add is:library search filter ([b05a5eb](https://gitlab.com/bherville/mundus/commit/b05a5eb))
- feat: add missing dependency exporter and preserve window state ([98f0a1e](https://gitlab.com/bherville/mundus/commit/98f0a1e))
- feat: bulk auto-install missing dependencies ([1f03410](https://gitlab.com/bherville/mundus/commit/1f03410))
- feat: bypass strict search filter in autolink by fuzzy matching against cached list ([fedb3ad](https://gitlab.com/bherville/mundus/commit/fedb3ad))
- feat: make dependencies section collapsible ([a6fcee1](https://gitlab.com/bherville/mundus/commit/a6fcee1))
- feat: make required by section collapsible ([bebdf5b](https://gitlab.com/bherville/mundus/commit/bebdf5b))
- feat(dependency-tracking): implement addon dependency tracking and universal autocomplete ([47dd625](https://gitlab.com/bherville/mundus/commit/47dd625))
- feat(ui): move Resolve Missing Dependencies to primary header actions ([42f6958](https://gitlab.com/bherville/mundus/commit/42f6958))
- feat(ui): move wizard export to footer dropdown ([dad312e](https://gitlab.com/bherville/mundus/commit/dad312e))
- feat(ui): repurpose unmanaged wizard to support missing dependencies ([4cadd6f](https://gitlab.com/bherville/mundus/commit/4cadd6f))
- chore: add ESLint configuration for React Hooks ([9babff5](https://gitlab.com/bherville/mundus/commit/9babff5))

## <small>0.19.2 (2026-06-22)</small>

- Merge branch '23-fix-profiller-load-times' into 'main' ([ed08b66](https://gitlab.com/bherville/mundus/commit/ed08b66)), closes [#23](https://gitlab.com/bherville/mundus/issues/23)
- fix: add /reloadui warning for Measured Load times ([b52debb](https://gitlab.com/bherville/mundus/commit/b52debb))

## <small>0.19.1 (2026-06-22)</small>

- Merge branch '20-version-fix' into 'main' ([ddb5506](https://gitlab.com/bherville/mundus/commit/ddb5506)), closes [#20](https://gitlab.com/bherville/mundus/issues/20)
- style: remove inline changelog rendering in about screen ([eb42229](https://gitlab.com/bherville/mundus/commit/eb42229))
- chore: remove debug prompts blocking execution termination ([08f0490](https://gitlab.com/bherville/mundus/commit/08f0490))
- chore: rename About Mundus to About in Sidebar ([a1ac248](https://gitlab.com/bherville/mundus/commit/a1ac248))
- chore: update wails frontend bindings for load metrics ([5de864e](https://gitlab.com/bherville/mundus/commit/5de864e))
- fix: build artifacts using correctly bumped version during release ([b2d22c5](https://gitlab.com/bherville/mundus/commit/b2d22c5))

## 0.19.0 (2026-06-22)

- Merge branch '19-addon-load-time-analysis' into 'main' ([f12aea5](https://gitlab.com/bherville/mundus/commit/f12aea5))
- Merge branch 'main' into 19-addon-load-time-analysis ([a54b462](https://gitlab.com/bherville/mundus/commit/a54b462))
- style: improve PerformanceView responsiveness and explain Impact Score ([d529d70](https://gitlab.com/bherville/mundus/commit/d529d70))
- chore: clean up old PerformanceAnalysisModal.tsx and update version manifests ([870a97d](https://gitlab.com/bherville/mundus/commit/870a97d))
- chore: remove InstallMundusProfiler from wails bindings ([3296e5a](https://gitlab.com/bherville/mundus/commit/3296e5a))
- feat: implement addon load time analysis and companion profiler ([31e6ed3](https://gitlab.com/bherville/mundus/commit/31e6ed3))
- feat: internal mundus addon provider for managed profiler ([d3cbe25](https://gitlab.com/bherville/mundus/commit/d3cbe25))
- feat: move Impact Analysis to dedicated view tab ([de3b064](https://gitlab.com/bherville/mundus/commit/de3b064))
- fix: change profiler version to 0.0.1 ([81f665d](https://gitlab.com/bherville/mundus/commit/81f665d))
- fix: correctly handle 0ms load times and N/A states in UI ([d886cf0](https://gitlab.com/bherville/mundus/commit/d886cf0))
- fix: use composite provider in app startup and throw error in installAddon ([15c62e8](https://gitlab.com/bherville/mundus/commit/15c62e8))

## <small>0.18.1 (2026-06-21)</small>

- Merge branch '17-change-log' into 'main' ([cf6cfab](https://gitlab.com/bherville/mundus/commit/cf6cfab))
- fix: resolve duplicate changelogs, update UI, fix Windows updater elevation, and correct installer b ([3f8f933](https://gitlab.com/bherville/mundus/commit/3f8f933))

## 0.18.0 (2026-06-21)

- Merge branch '17-change-log' into 'main' ([9e891b6](https://gitlab.com/bherville/mundus/commit/9e891b6)), closes [#17](https://gitlab.com/bherville/mundus/issues/17)
- style: organize action bar buttons into primary and external groups ([2abb575](https://gitlab.com/bherville/mundus/commit/2abb575))
- fix: support changelog version headers with inline descriptions ([918747c](https://gitlab.com/bherville/mundus/commit/918747c))
- fix: toggle alignment and changelog overview version display ([c80c24d](https://gitlab.com/bherville/mundus/commit/c80c24d))
- docs: update changelogParser comment ([cbf805d](https://gitlab.com/bherville/mundus/commit/cbf805d))
- feat: implement addon changelog display, version selector, and bbcode parser ([68ce91a](https://gitlab.com/bherville/mundus/commit/68ce91a))

## 0.17.0 (2026-06-21)

- Merge branch '17-change-log' into 'main' ([089cceb](https://gitlab.com/bherville/mundus/commit/089cceb))
- ci: optimize resource requests and limit concurrency ([0141bb2](https://gitlab.com/bherville/mundus/commit/0141bb2))
- feat: add changelog modal to view release notes ([ec62f4f](https://gitlab.com/bherville/mundus/commit/ec62f4f))

## 0.16.0 (2026-06-21)

- Merge branch '16-update-check-transparency' into 'main' ([7e95b50](https://gitlab.com/bherville/mundus/commit/7e95b50)), closes [#16](https://gitlab.com/bherville/mundus/issues/16)
- feat: enhance app update check with detailed progress logging ([8b5323b](https://gitlab.com/bherville/mundus/commit/8b5323b))

## <small>0.15.1 (2026-06-21)</small>

- Merge branch 'fix-addon-toggling-ui' into 'main' ([dd1971c](https://gitlab.com/bherville/mundus/commit/dd1971c))
- fix: resolve addon toggle UI state and add enabled/disabled sort ([ce66c18](https://gitlab.com/bherville/mundus/commit/ce66c18))

## 0.15.0 (2026-06-21)

- Merge branch '13-auto-update' into 'main' ([1705de7](https://gitlab.com/bherville/mundus/commit/1705de7)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)
- Merge branch '14-addon-toggling' into 'main' ([ef9f871](https://gitlab.com/bherville/mundus/commit/ef9f871)), closes [#14](https://gitlab.com/bherville/mundus/issues/14)
- fix: host binaries directly on gitlab pages to bypass private repo auth ([c1bddb9](https://gitlab.com/bherville/mundus/commit/c1bddb9))
- fix(ci): remove unused public artifact from release job ([bf84ff4](https://gitlab.com/bherville/mundus/commit/bf84ff4))
- feat: implement addon toggling from UI (#14) ([de6f329](https://gitlab.com/bherville/mundus/commit/de6f329)), closes [#14](https://gitlab.com/bherville/mundus/issues/14)
- feat: implement app auto-update via gitlab pages ([6b7496f](https://gitlab.com/bherville/mundus/commit/6b7496f)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)
- feat: implement native b2 authorization for private bucket updates ([99c2d2b](https://gitlab.com/bherville/mundus/commit/99c2d2b))
- feat: migrate auto-updater hosting from gitlab pages to backblaze b2 ([1256484](https://gitlab.com/bherville/mundus/commit/1256484))
- chore(release): 0.15.0 [skip ci] ([5663866](https://gitlab.com/bherville/mundus/commit/5663866))

## 0.15.0 (2026-06-21)

- Merge branch '13-auto-update' into 'main' ([1705de7](https://gitlab.com/bherville/mundus/commit/1705de7)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)
- feat: implement app auto-update via gitlab pages ([6b7496f](https://gitlab.com/bherville/mundus/commit/6b7496f)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)
- feat: implement native b2 authorization for private bucket updates ([99c2d2b](https://gitlab.com/bherville/mundus/commit/99c2d2b))
- feat: migrate auto-updater hosting from gitlab pages to backblaze b2 ([1256484](https://gitlab.com/bherville/mundus/commit/1256484))
- fix: host binaries directly on gitlab pages to bypass private repo auth ([c1bddb9](https://gitlab.com/bherville/mundus/commit/c1bddb9))

## <small>0.14.1 (2026-06-20)</small>

- Merge branch '15-perf-optimize-gitlab-ci-pipeline-and-kubernetes-runner-performance' into 'main' ([3fd09bc](https://gitlab.com/bherville/mundus/commit/3fd09bc)), closes [#15](https://gitlab.com/bherville/mundus/issues/15)
- perf: optimize GitLab CI pipeline and Kubernetes runner performance ([42fed1a](https://gitlab.com/bherville/mundus/commit/42fed1a)), closes [#15](https://gitlab.com/bherville/mundus/issues/15)

## 0.14.0 (2026-06-20)

- Merge branch '11-addon-details-view-ui' into 'main' ([672a3ec](https://gitlab.com/bherville/mundus/commit/672a3ec)), closes [#11](https://gitlab.com/bherville/mundus/issues/11) [#11](https://gitlab.com/bherville/mundus/issues/11)
- fix: use custom appicon in about page ([c4063b4](https://gitlab.com/bherville/mundus/commit/c4063b4))
- fix: use GitLab icon instead of GitHub on About page ([cc62b30](https://gitlab.com/bherville/mundus/commit/cc62b30))
- chore: update wails bindings for GetVersion ([7aa12e0](https://gitlab.com/bherville/mundus/commit/7aa12e0))
- feat: Add addon details view slide-over drawer UI (resolves #11) ([b803b7e](https://gitlab.com/bherville/mundus/commit/b803b7e)), closes [#11](https://gitlab.com/bherville/mundus/issues/11)
- feat: determine version dynamically from backend via embedded wails.json ([948b97b](https://gitlab.com/bherville/mundus/commit/948b97b))
- style: update Profiles page to use app-wide themes and components ([cbb88cb](https://gitlab.com/bherville/mundus/commit/cbb88cb))

## 0.13.0 (2026-06-20)

- chore: add stdin pause to debug build to prevent console from closing immediately on exit ([713f32e](https://gitlab.com/bherville/mundus/commit/713f32e))
- chore: temporarily enable debug build and console stdout to diagnose silent crash on user machine ([2ae45ee](https://gitlab.com/bherville/mundus/commit/2ae45ee))
- chore: trigger release pipeline ([f5b0f25](https://gitlab.com/bherville/mundus/commit/f5b0f25))
- chore(ci): set GIT_DEPTH to 0 for full tag history in semantic-release ([cf12fa9](https://gitlab.com/bherville/mundus/commit/cf12fa9))
- Merge branch '10-branding-and-about-screen' into 'main' ([414d07e](https://gitlab.com/bherville/mundus/commit/414d07e)), closes [#10](https://gitlab.com/bherville/mundus/issues/10)
- fix(core): initialize contexts map in default config to prevent nil map panic on first launch ([ae4fb5f](https://gitlab.com/bherville/mundus/commit/ae4fb5f))
- fix(core): populate active context paths into legacy config structure to resolve relative path bugs ([5341abf](https://gitlab.com/bherville/mundus/commit/5341abf))
- fix(desktop): extract numeric ESOUI ID from URL before queuing downloads to prevent 404 errors ([28563a0](https://gitlab.com/bherville/mundus/commit/28563a0))
- fix(desktop): improve Minion import performance and remove debug window ([fbf90c3](https://gitlab.com/bherville/mundus/commit/fbf90c3))
- fix(installer): remove quotes around DisplayIcon registry value to fix generic icon bug in windows i ([2208a44](https://gitlab.com/bherville/mundus/commit/2208a44))
- fix(ui): strip BBCode tags and decode HTML entities in addon descriptions ([55be75e](https://gitlab.com/bherville/mundus/commit/55be75e))
- fix(windows): force icon regeneration and add silent crash logging ([7f3749b](https://gitlab.com/bherville/mundus/commit/7f3749b))
- fix(windows): force kill running mundus.exe in setup and redirect stdout for Windows GUI crash loggi ([f6fd954](https://gitlab.com/bherville/mundus/commit/f6fd954))
- fix(windows): resolve stale icon caching and WebView2 runtime errors ([d5fedc0](https://gitlab.com/bherville/mundus/commit/d5fedc0))
- fix(windows): revert to pure Go WebView2Loader to avoid missing C++ DLL dependencies on non-dev mach ([5c239fa](https://gitlab.com/bherville/mundus/commit/5c239fa))
- fix(windows): switch to -webview2 embed to force silent WebView2 deployment/repair on corrupt target ([350a89e](https://gitlab.com/bherville/mundus/commit/350a89e))
- fix(windows): switch to native_webview2loader to resolve silent crash on Explorer launch ([6b82734](https://gitlab.com/bherville/mundus/commit/6b82734))
- feat: Add branding and about screen for work item 10 ([65467b7](https://gitlab.com/bherville/mundus/commit/65467b7))
- feat(installer): add .onInit function to silently uninstall previous version for clean upgrades ([1b17400](https://gitlab.com/bherville/mundus/commit/1b17400))
- feat(installer): add publisher, icon, and size metadata to registry and add finish page to launch UI ([0ce01c2](https://gitlab.com/bherville/mundus/commit/0ce01c2))
- feat(installer): dynamically hide launch checkbox if desktop UI is not installed ([5471d07](https://gitlab.com/bherville/mundus/commit/5471d07))
- feat(windows): fix exe icons, version info metadata, and Explorer launching issues ([a4abc5b](https://gitlab.com/bherville/mundus/commit/a4abc5b))
- docs: update EULA to adhere to Microsoft Edge WebView2 redistribution terms and disclosures ([e8f0355](https://gitlab.com/bherville/mundus/commit/e8f0355))

## <small>0.10.1 (2026-06-19)</small>

- Fix Windows UI startup and fully implement logging flags ([3e54852](https://gitlab.com/bherville/mundus/commit/3e54852))
- Merge branch 'fix-linux-packages-release' into 'main' ([8b333b9](https://gitlab.com/bherville/mundus/commit/8b333b9))
- Merge branch 'fix-windows-startup' into 'main' ([b929959](https://gitlab.com/bherville/mundus/commit/b929959))
- fix(release): add linux deb and rpm packages to release assets ([5d73f00](https://gitlab.com/bherville/mundus/commit/5d73f00))

## 0.10.0 (2026-06-19)

- Merge branch '8-implement-linux-installer' into 'main' ([2e1b03a](https://gitlab.com/bherville/mundus/commit/2e1b03a)), closes [#8](https://gitlab.com/bherville/mundus/issues/8)
- feat: implement linux installer build process for deb and rpm ([9ef5a2f](https://gitlab.com/bherville/mundus/commit/9ef5a2f))

## <small>0.9.3 (2026-06-19)</small>

- Merge branch '9-nsis-ui-launch-fix' into 'main' ([4f60a1f](https://gitlab.com/bherville/mundus/commit/4f60a1f))
- fix: set webview2 user data path to appdata to allow UI to launch when installed in Program Files ([59f9a69](https://gitlab.com/bherville/mundus/commit/59f9a69))

## <small>0.9.2 (2026-06-19)</small>

- Merge branch '9-nsis-ui-launch-fix' into 'main' ([e4bd828](https://gitlab.com/bherville/mundus/commit/e4bd828)), closes [#9](https://gitlab.com/bherville/mundus/issues/9)
- Merge branch 'chore/optimize-ci-builds' into 'main' ([c27a8a7](https://gitlab.com/bherville/mundus/commit/c27a8a7))
- fix: use /oname in NSIS script to avoid AV file locking issues during Rename ([4be13e4](https://gitlab.com/bherville/mundus/commit/4be13e4))
- ci: organize release artifacts by categorizing checksums as other ([abab5f0](https://gitlab.com/bherville/mundus/commit/abab5f0))

## <small>0.9.1 (2026-06-19)</small>

- Merge branch '7-ci-move-builds' into 'main' ([2730ec0](https://gitlab.com/bherville/mundus/commit/2730ec0)), closes [#7](https://gitlab.com/bherville/mundus/issues/7)
- Merge branch 'chore/optimize-ci-builds' into 'main' ([822ea77](https://gitlab.com/bherville/mundus/commit/822ea77))
- ci: delegate wails frontend build to nx to utilize caching ([695a1e9](https://gitlab.com/bherville/mundus/commit/695a1e9))
- ci: eliminate redundant builds in test pipeline ([d561b1b](https://gitlab.com/bherville/mundus/commit/d561b1b))
- ci: move Linux and Windows package builds to separate build stages ([5d86036](https://gitlab.com/bherville/mundus/commit/5d86036)), closes [#7](https://gitlab.com/bherville/mundus/issues/7)
- ci: specify cache outputs for build targets to properly cache binaries ([d28aa04](https://gitlab.com/bherville/mundus/commit/d28aa04))
- fix: trigger patch release ([a25a740](https://gitlab.com/bherville/mundus/commit/a25a740))

## 0.9.0 (2026-06-19)

- Merge branch '6-feat-windows-nsis-installer-for-mundus-ui-and-cli' into 'main' ([828e301](https://gitlab.com/bherville/mundus/commit/828e301)), closes [#6](https://gitlab.com/bherville/mundus/issues/6)
- Fix: Intermediate layers of the builder image are now pushed so Kaniko doesnt have to completely reb ([1420f4a](https://gitlab.com/bherville/mundus/commit/1420f4a))
- feat: Windows NSIS Installer for Mundus UI and CLI ([5a2f814](https://gitlab.com/bherville/mundus/commit/5a2f814))
- feat: Windows NSIS Installer for Mundus UI and CLI ([bbc5718](https://gitlab.com/bherville/mundus/commit/bbc5718))

## 0.8.0 (2026-06-19)

- Merge branch '5-add-cobra-logging-flags' into 'main' ([02d014f](https://gitlab.com/bherville/mundus/commit/02d014f)), closes [#5](https://gitlab.com/bherville/mundus/issues/5)
- feat: add Cobra CLI logging flags to UI binary ([653884d](https://gitlab.com/bherville/mundus/commit/653884d))

## <small>0.7.1 (2026-06-19)</small>

- Merge branch '3-implement-more-unit-tests' into 'main' ([4a31f9a](https://gitlab.com/bherville/mundus/commit/4a31f9a)), closes [#3](https://gitlab.com/bherville/mundus/issues/3)
- fix: incorrect webview2 runtime ([d30f429](https://gitlab.com/bherville/mundus/commit/d30f429))
- ci: cache Go modules in GitLab CI to resolve cache warning ([3de467f](https://gitlab.com/bherville/mundus/commit/3de467f))
- test: implement core, cli, and frontend unit testing (#3) ([cce2a80](https://gitlab.com/bherville/mundus/commit/cce2a80)), closes [#3](https://gitlab.com/bherville/mundus/issues/3)

## 0.7.0 (2026-06-19)

- Merge branch '4-streamline-gitlab-ci-build' into 'main' ([6784333](https://gitlab.com/bherville/mundus/commit/6784333)), closes [#4](https://gitlab.com/bherville/mundus/issues/4)
- fix(desktop): sort by Needs Attention by default in My Addons ([6df764e](https://gitlab.com/bherville/mundus/commit/6df764e))
- feat: streamline gitlab ci build and release process ([c6d5e7d](https://gitlab.com/bherville/mundus/commit/c6d5e7d)), closes [#4](https://gitlab.com/bherville/mundus/issues/4)

## <small>0.6.3 (2026-06-18)</small>

- fix: trigger release to apply changesets config ([8139208](https://gitlab.com/bherville/mundus/commit/8139208))
- chore(release): group changeset commits into a dedicated section ([b788cc3](https://gitlab.com/bherville/mundus/commit/b788cc3))

## [0.6.2](https://gitlab.com/bherville/mundus/compare/v0.6.1...v0.6.2) (2026-06-18)

### Bug Fixes

- trigger release to apply new asset configuration ([687487b](https://gitlab.com/bherville/mundus/commit/687487b3151c4c5eeb86f76a94e305e2d386240c))

## [0.6.1](https://gitlab.com/bherville/mundus/compare/v0.6.0...v0.6.1) (2026-06-18)

### Bug Fixes

- remove wails clean flag to preserve linux binaries during windows build ([6afed49](https://gitlab.com/bherville/mundus/commit/6afed499ae55bdffb4ba8f289aec88c565d325d7))

# [0.6.0](https://gitlab.com/bherville/mundus/compare/v0.5.6...v0.6.0) (2026-06-18)

### Features

- migrate from changesets to semantic-release ([078ad53](https://gitlab.com/bherville/mundus/commit/078ad53d389e34c4b2c5e86cd7a22fbdb9676a6f))

# mundus

## 0.5.6

### Patch Changes

- fdc9ec2: Added LICENSE

## 0.5.5

### Patch Changes

- 4094420: Added Missing Release Artifacts

## 0.5.4

### Patch Changes

- e849a7a: The Windows binaries are now generated via linux builder

## 0.5.3

### Patch Changes

- 9d503d4: Fixed Tailwind v4 Build Issue

## 0.5.2

### Patch Changes

- 94936ca: Fixed Incorrect NPM Install Method

## 0.5.1

### Patch Changes

- fde0a49: fix: use robust 100% height instead of vh to ensure webview scaling on window resize

## 0.5.0

### Minor Changes

- 162709c: feat: implement multi-context support (#26)

  ### Multi-Environment Support & UI Enhancements
  - **Auto-Detect**: Scans available local drives and explicitly locates Windows User folders (even under Wine/Proton linux translations) to find "Live" and "PTS" ESO environments.
  - **Context Management**: Added robust switching between Live and PTS environments, both in the UI Sidebar and via the CLI.
  - **UI Consolidation**: Removed the redundant "Updates" screen, moving update indicators and checks directly into the "My Addons" view.
  - **Persistent Defaults**: Context switching now permanently saves your preferred default context across application restarts.
  - **CLI Parity**: Added `mundus-cli context auto-detect` command to mirror frontend capabilities.

### Patch Changes

- c164696: perf: optimize addon update checks and resolve UI freeze

  ### Update Checking Optimizations
  - **API Migration**: Migrated ESOUI update checking from HTML scraping to the official JSON API (`api.mmoui.com/v3`).
  - **Caching**: Implemented in-memory caching for the 2.4MB API file list.
  - **Speed**: Removed hard-coded sleep delays from the CLI and Desktop update loops, as network delays are no longer necessary.
  - **Force Update**: Added force-update functionality with a cache clearing interface (`--force` in CLI, `force` arg in UI).
  - **Stability**: Implemented IPC event throttling (max 10fps) in the queue manager to resolve React UI freezes caused by high-throughput synchronous progress emissions.

## 0.4.0

### Minor Changes

- a9d9baa: Added a Linking Wizard to interactively help users resolve and link unmanaged addons with ESOUI.

## 0.3.0

### Minor Changes

- 2222ce5: Added a Linking Wizard to interactively help users resolve and link unmanaged addons with ESOUI.

## 0.2.2

### Patch Changes

- 4604127: Fix addon update detection discrepancy where Mundus reported completely different addons needing updates than Minion due to bugs in version comparison. Also fixed a CI build failure on Windows runners by using cross-platform environment variables.
- 4604127: fix(desktop): resolve duplicate React keys and unstable sorting for multi-folder addons under Needs Attention

## 0.2.1

### Patch Changes

- 2bef0a0: Fix addon update detection discrepancy where Mundus reported completely different addons needing updates than Minion due to bugs in version comparison. Also fixed a CI build failure on Windows runners by using cross-platform environment variables.

## 0.2.0

### Minor Changes

- 3c50e3b: ### Architectural Overhaul: Go Workspace Monorepo & CLI Extraction

  This release introduces a major architectural restructuring of the backend, transitioning the codebase into a robust Go Workspace (`go.work`) monorepo.

  **Key Changes:**

  1. **Independent CLI Executable (`apps/cli`)**
     - Extracted the headless CLI functionality from the Wails UI runtime.
     - The CLI is now an independent peer project powered by Cobra and Viper.
     - It supports listing, installing, searching, and managing backups entirely from the terminal, with options for JSON/YAML/Table output formats (`--output`).
     - Added a highly detailed, real-time progress bar interface for `update` commands with dynamic rendering.
     - The `update` subcommand now processes both update checks and installations concurrently, governed by a configurable `--concurrency` flag (defaulting to 3) to mirror the UI queue's performance while still enforcing strict API rate-limit delays.
     - Added `--dry-run` flag support to quickly preview pending updates without initiating the download sequence.
  2. **Core Logic Extraction (`libs/core`)**
     - Decoupled all shared business logic (`manager`, `store`, `backup`, `profile`, `provider`, `esoui`) from the `apps/desktop/internal` namespace.
     - Shifted these packages into a standalone, versionable Go module: `libs/core`.
     - The Wails Desktop UI now imports from `gitlab.com/bherville/mundus/libs/core`, drastically reducing its footprint and isolating GUI concerns from core functionality.
  3. **CI/CD Pipeline & Nx Enhancements**
     - Updated GitHub Action workflows (`pr.yml` and `release.yml`) to cleanly cross-compile both the Wails UI and the CLI binaries simultaneously using dynamic matrix strategies.
     - Wired up Nx `project.json` configurations (`windows-amd64`, `linux-amd64`, `linux-arm64`) across `apps/desktop` and `apps/cli` to support seamless, unified build execution and checksum generation across both applications.
     - Transitioned CI runner commands from `npx` to `pnpm` to eliminate internal `.npmrc` configuration warnings during builds.

  ### UI & UX Standardizations
  1. **`AddonUrlInput` Standardization**
     - Introduced a highly reusable, centralized React component (`AddonUrlInput.tsx`) to handle ESOUI URL parsing states.
     - Completely refactored the UI to deploy this component across all applicable interfaces: `DownloadsView`, `UnmanagedResolver`, and `ResolveConflictModal`.
     - The `Resolve Match` modal now provides users with a direct fallback mechanism to manually paste an Addon URL or ID if auto-resolution fails or no potential matches are found.

  ### Bug Fixes
  - **Needs Attention False Positives:** Resolved a persistent backend versioning issue where addons containing non-SemVer compliant version formats (e.g., 4-part versions like `2.0.1.9` found in `Shissu's LUA Memory`) were falling back to a fragile string-equality check. Replaced the logic with a robust, dynamically-sized numerical string parser and integrated preemptive whitespace trimming, successfully preventing these addons from being indefinitely flagged as "Needs Attention" or conflicting.

## 0.1.6

### Patch Changes

- 567dc88: fix: sort function for addons now strictly sorts Needs Attention items at the top and correctly handles case-insensitivity
- 7d50792: fix: make addon manifest parsing case-insensitive and properly handle extensions

## 0.1.5

### Patch Changes

- a144874: feat: implement queue system settings and concurrency limiters

## 0.1.4

### Patch Changes

- 3525736: Implement dependency visualization and orphaned library cleanup tool (issue 25), and fix uninstallation bug.

## 0.1.3

### Patch Changes

- 04e991e: Added search, filter, and sort capabilities to the My Addons screen, including Author filters and an optimized Auto-Linker fuzzy matching algorithm.

## 0.1.2

### Patch Changes

- dc7c5a3: Feature: Added "Automatically Check for Updates" on launch, a background scanning indicator, and an "Update All" button on the My Addons page.

## 0.1.1

### Patch Changes

- f32378e: Implement Addon Profiles / Loadouts to quickly swap between addon setups, and added Cloud Sync configuration for custom prefixes and direct backend linking.
- f32378e: Implement Cloud Sync for backups (Google Drive and S3)

## 0.0.3

### Minor Changes

- 6138b5d: feat: implement addon action menu and saved variables path config
- 8aec262: Implemented a new Theme System allowing users to switch between Light, Dark, and System default UI modes.

## 0.0.2

### Patch Changes

- 12def2d: Refactored React components to enforce reuse, implemented background task cancellation in backend and frontend, and excluded unmanaged addons from update checks.

  ### Features & Refactoring
  - **Background Task Cancellation**: Upgraded the queue manager (`internal/queue/queue.go`) to use Go's standard `context.Context` to cleanly abort running operations. Refactored backend task handlers in `app.go` (`autoLinkUnmanaged`, `QueueUpdateCheck`, `QueueDownload`) to check `ctx.Done()` and exit gracefully. Added a "Cancel Task" button to the task UI and updated statuses.
  - **Unmanaged Addon Update Exclusions**: Excluded unmanaged addons from update checks in `QueueUpdateCheck` to prevent redundant ESOUI API calls. Added a dedicated "Unmanaged Addons" section in the Updates view to display these addons.
  - **Component Standardization**: Created `UIComponents.tsx` (reusable components for Loading, Error, Empty State, and Page Headers) and `TaskComponents.tsx` (reusable components for Task Status Badges, Logs, and Queue Cancel button) to eliminate UI duplication. Refactored `InstalledView`, `UpdatesView`, `DownloadsView`, `QueueView`, `QueueModal`, and `Sidebar` to consume these shared components.

- cbcec55: Updated GitHub Actions checkout, setup-node, and action-setup workflows to use v6 to resolve Node.js 20 deprecation warnings.

## 0.0.1

### Patch Changes

- 909113c: Initial release of the Mundus application with automated CI/CD!

  ### Features
  - **Application Core**: Built with Wails, Go, and React.
  - **ESOUI Integration**: Search, download, and install add-ons directly from ESOUI.
  - **Local Management**: Scan and auto-link unmanaged add-ons from your local ESO directory.
  - **Minion Import**: Import existing `minion.xml` configuration to seamlessly migrate your add-ons.
  - **Export/Import**: Backup your add-on list to CSV/JSON format.
  - **Background Queue**: Asynchronous downloading and installation system for add-ons.

  ### UI & UX
  - Modern, responsive React+Vite frontend with views for Queue Management, Installed Addons, and Settings.
  - Quick setup wizard for first-time users.

  ### Infrastructure
  - Automated multi-platform builds for Windows (x64/ARM) and Linux (x64/ARM).
  - Husky pre-push hooks to enforce changesets and ensure clean commits.

- 88187d2: feat(ci): automate version bumping and releases without a PR
- eeede5f: fix: add implicitDependencies to desktop project to avoid nx race condition
- cccc130: fix: add version fields to package.json so changesets can bump them
- 6a59fdc: fix: add root to pnpm workspace
