# mundus-tools

## 0.86.2

## 0.86.1

## 0.86.0

## 0.85.1

## 0.85.0

## 0.84.1

## 0.84.0

## 0.83.1

## 0.83.0

## 0.82.0

## 0.81.0

## 0.80.0

## 0.79.1

## 0.79.0

## 0.78.1

## 0.78.0

## 0.77.1

## 0.77.0

## 0.76.0

## 0.75.0

## 0.74.0

## 0.73.1

## 0.73.0

## 0.72.1

## 0.72.0

## 0.71.0

## 0.70.0

## 0.69.0

## 0.68.2

## 0.68.1

## 0.68.0

## 0.67.0

## 0.66.2

## 0.66.1

## 0.66.0

## 0.65.3

## 0.65.2

## 0.65.1

## 0.65.0

## 0.64.0

## 0.63.0

## 0.62.4

### Patch Changes

### Improvements

- **CI & Build Pipeline Efficiency**: Scoped CI test, build, and deployment jobs to only affected projects using the Nx dependency graph, decoupled backend worker versioning from desktop releases, and sped up local pre-commit checks.

## 0.62.3

## 0.62.2

## 0.62.1

## 0.62.0

## 0.61.2

## 0.61.1

## 0.61.0

## 0.60.1

## 0.60.0

## 0.59.2

## 0.59.1

## 0.59.0

## 0.58.0

## 0.57.3

## 0.57.2

## 0.57.1

## 0.57.0

## 0.56.9

### Patch Changes

### Improvements

- **Release Automation**: Optimized Backblaze B2 binary uploads by disabling keep-alive socket reuse, disabling `Expect: 100-continue` handshake delays, and buffering payloads upfront to prevent gateway stalls and timeouts.

## 0.56.8

## 0.56.7

## 0.56.6

## 0.56.5

### Patch Changes

### Improvements

- **Release Automation**: Added connection, socket, and request timeouts alongside exponential backoff stream retries to B2 release artifact uploads, ensuring stalled TCP streams fail fast and retry cleanly without timing out the pipeline runner.
- **Continuous Integration**: Added automatic job retry directives for runner timeouts to release and build jobs, and hardened release job retries to be idempotent when version bumps were previously pushed to remote.

## 0.56.4

## 0.56.3

## 0.56.2

## 0.56.1

## 0.56.0

## 0.55.0

## 0.54.0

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

- f1dd689: Overhaul CI pipeline, runner config, and dependency caching to dramatically reduce build times and prevent OOM/node resource starvation

## 0.42.0

## 0.41.0

## 0.40.0

## 0.39.2

## 0.39.1

## 0.39.0

## 0.38.1

## 0.38.0

### Patch Changes

- 1fad2de: feat(share): add addon sharing and list sharing via web links and mundus:// protocol

  - Created core `share` package supporting single addon and addon list links with validation and compression
  - Added web share URL generator using `https://apps.bherville.com/mundus/s/...`
  - Added Share buttons to addon details modal, card action menu, and installed addons view
  - Integrated deep link handler in desktop app to automatically preview shared addon lists via the import wizard
  - Added CLI commands: `mundus-cli share [<id>|--all] [--raw]` and `mundus-cli import-link <url|uri>`
  - Registered macOS `CFBundleURLTypes` in `Info.plist` and Wails `OnUrlOpen` hook
  - Added Linux package post-install MIME/desktop database update scripts

## 0.37.0

### Minor Changes

- afacff6: feat(cdn): update releases and addons endpoints to apps.bherville.com

  - Set default Cloudflare releases base URL to `https://apps.bherville.com/mundus`
  - Set default Cloudflare addons base URL to `https://apps.bherville.com/mundus-addons`
  - Added legacy fallback support to updater and addons client for `mundus.bherville.com`
  - Updated marketing/landing UI (`apps/web`) links to point to `apps.bherville.com/mundus-addons`
  - Updated `tools/cloudflare-purge.js` to purge both primary (`apps.bherville.com/mundus`) and legacy (`mundus.bherville.com/releases`) cache prefixes and files
  - Added direct worker Cache API invalidation via `Cache-Control: no-cache` requests
  - Configured CI variables in `.gitlab-ci.yml` pointing to `https://apps.bherville.com`

## 0.36.3

## 0.36.2

## 0.36.1

## 0.36.0

## 0.35.0

## 0.34.0

## 0.33.7

### Patch Changes

- d8d7763: Eliminated visible console window popups during the Windows automatic update and NSIS installer setup process while preserving required application shutdown behavior:
  - Updated the NSIS installer script (`tools/installer/mundus.nsi`) to use the `nsExec::Exec` plugin instead of `ExecWait` when running `taskkill` to terminate running instances of `mundus.exe` and `mundus-cli.exe`. This ensures existing application processes are closed silently without popping up a visible DOS/command prompt window prior to overwriting or removing files during installation, upgrade, or uninstallation.
  - Added silent pre-termination of `mundus.exe` and `mundus-cli.exe` to `.onInit` and `un.onInit` installer/uninstaller initialization hooks so processes are cleanly stopped before previous installations are removed or files are replaced.
  - Updated `apps/desktop/updater.go` on Windows to set `CREATE_NO_WINDOW` (`SysProcAttr.HideWindow = true`) when spawning `cmd.exe /c start` to launch `MundusSetup.exe`. This prevents `cmd.exe` from flashing a command prompt window while still ensuring `ShellExecute` correctly triggers the UAC elevation prompt for `MundusSetup.exe`.

## 0.33.6

## 0.33.5

## 0.33.4

## 0.33.3

### Patch Changes

- 7dcfe6b: fix(ci): improve Cloudflare CDN cache purging and set explicit cache-control headers on upload.

  - Added a post-purge verification step to `cloudflare-purge.js` with a zone-wide `purge_everything` fallback.
  - Added explicit `Cache-Control` metadata (with short max-age/s-maxage TTLs) in `b2-upload.js` to override B2's default 24h caching on the edge.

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

### Patch Changes

- 078c5e7: # Release Artifact Lifecycle & Cloudflare Cache Purging Separation

  - **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.
  - **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

## 0.32.3

### Patch Changes

- a71bd03: # Release Artifact Lifecycle & Cloudflare Cache Purging Separation

  - **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.
  - **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

## 0.32.2

### Patch Changes

- 9a93217: # Migration to Cloudflare CDN & Automated Cache Purging

  ### 1. Cloudflare CDN Update Infrastructure
  - **Build Configuration (`buildconfig`)**: Introduced a compile-time build-configuration utility supporting `"cloudflare"` (default) and `"b2-direct"` update modes. Update modes and URLs are fully configurable via env vars (`MUNDUS_UPDATE_MODE`, `MUNDUS_REGISTRY_URL`, `MUNDUS_RELEASES_URL`) and compiler linker flags (`-ldflags`).
  - **Registry Client Skip-Auth**: Updated the Go client library (`libs/core/provider/mundus`) to omit authorization headers and bypass B2 authentication checks when accessing addon registries and update metadata over the Cloudflare CDN.
  - **Direct Installer Downloads**: Configured the desktop updater (`apps/desktop/updater.go`) to download updates directly via Cloudflare CDN. Automatically resolves and constructs direct download URLs for Windows installers (`MundusSetup.exe`) and Linux packages (`.deb`, `.rpm`, or executables).

  ### 2. CI/CD & Build Tooling
  - **ldflags Propagation**: Updated `build-linux.sh` and `build-windows.sh` to inject the configured `MUNDUS_UPDATE_MODE` into the compiled binaries at build time.
  - **Dynamic B2 Artifact Uploads**: Refactored the asset publication script (`tools/b2-upload.js`) to dynamically discover and upload all compiled packages, installer executables, and `.sha256` checksums from the desktop build directory. It automatically maps MIME headers and writes the `latest-version.json` release manifest.

  ### 3. Surgical Cache Purging
  - **Post-Upload Purge**: Integrated surgical cache purging in `tools/b2-upload.js` using Node's native `fetch` and Cloudflare's REST API. When `MUNDUS_CDN_URL`, `CLOUDFLARE_ZONE_ID`, and `CLOUDFLARE_API_TOKEN` are set, it automatically evicts edge-cached versions of `latest-version.json`, checksums, and package installers to guarantee immediate update availability.

  ### 4. i18n & User Interface
  - **Localization**: Localized the update consent modal (`UpdateConsentModal.tsx`) in both English and German using `react-i18next`, eliminating hardcoded strings and correctly notifying users about update checks over the Mundus CDN.

## 0.32.1

### Patch Changes

- 23e38a4: Upgrade workspace package manager from version 9.0.0 to 11.8.0.

## 0.32.0

## 0.31.2

## 0.31.1

## 0.31.0

### Minor Changes

- 10d4f23: Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

  ### Architectural & CI/CD Changes
  - **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.
  - **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.
  - **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.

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

## 0.29.2

## 0.29.1

### Patch Changes

- 7c74229: Deduplicate and clean up release notes generation for GitLab releases. The release notes extraction script (`tools/extract-release-notes.js`) now aggregates changes by category (Major/Minor/Patch) and deduplicates identical entries across workspace packages, preventing duplicate notes from being published when multiple packages are version-bumped together.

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
