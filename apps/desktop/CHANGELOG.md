# desktop-backend

## 0.53.3

## 0.53.2

## 0.53.1

## 0.53.0

### Patch Changes

- ca7cce1: Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

## 0.51.1

### Patch Changes

- dc3e7da: Fix addon disabling logic to correctly format ESO AddOnSettings.txt and resolve folder names. Add per-account and per-character addon scopes, copy-from scope system, role-based profiles (templates), and persistent character-to-profile linking across Desktop UI and CLI.

## 0.51.0

## 0.50.1

### Patch Changes

- dbcb6cd: Fix multi-row addon update highlighting and row duplication when updating addons in My Addons

## 0.50.0

### Minor Changes

- b22c036: Automatic email verification dispatch on registration, interactive web verification click endpoint, and email verification resend capability with rate limiting and cooldowns across Desktop and CLI.

## 0.49.0

### Minor Changes

- 3ed0f7b: Implement social account recovery via Resend transactional emails & 6-digit OTP, portable recovery keys (`mundus-key-v1:...`), automatic SavedVariables backup identity embedding, and 365-day handle dormancy reclamation.

## 0.48.1

## 0.48.0

### Patch Changes

- 218cf55: Social Inbox: show pending sent friend requests, add numbered badges on the Inbox button/tabs, fix missed toasts for the first incoming item, and persist the "social profile was reset" warning as an Inbox system notice

## 0.47.4

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.1

## 0.46.0

## 0.45.1

### Patch Changes

- 0b72887: Fix social push notifications, friend request delivery, and real-time inbox state across worker, desktop backend, and frontend.

## 0.45.0

## 0.44.1

## 0.44.0

### Minor Changes

- e028743: feat(privacy,social): enhance social handle onboarding, unify privacy settings UI, and automate new privacy feature prompts (#74)

## 0.43.2

## 0.43.1

## 0.43.0

### Minor Changes

- 6a38867: refactor(privacy): create declarative privacy and external services framework (#73)
- 4e35191: feat(social): implement in-app addon sharing and social inbox (#70)
- 8d61fa8: feat(social-admin): add social db admin interface and API, and enforce privacy opt-outs (#72)

## 0.42.2

## 0.42.1

### Patch Changes

- f1dd689: Overhaul CI pipeline, runner config, and dependency caching to dramatically reduce build times and prevent OOM/node resource starvation

## 0.42.0

### Minor Changes

- 8f093dd: feat(deps): prompt and clean up orphaned library dependencies on addon uninstall (#64)

## 0.41.0

### Minor Changes

- 3c67ed3: feat(whats-new): add post-upgrade "What's New" modal with changelog parsing and unified prompt suppression (#65)

## 0.40.0

### Minor Changes

- fdd50e0: feat(privacy): add privacy settings page and onboarding wizard step with outside service opt-outs (#63)

## 0.39.2

## 0.39.1

### Patch Changes

- b5aaa8c: fix(share): support browser normalized URIs with trailing slashes and reliable window focus

  - Support browser-normalized deep links containing a trailing slash before the query string (`mundus://import/?ids=...`, `mundus://list/?ids=...`).
  - Add case-insensitive scheme matching (`mundus://`, `mundus:`) for CLI args and second instance launches.
  - Bring Mundus to the foreground and focus the window via `WindowSetAlwaysOnTop` toggle on second instance activation.

## 0.39.0

### Minor Changes

- e2112d5: feat(share): integrate URL shortener service and shared addon list import modal (#62)

  - **URL Shortener Service Integration**:
    - `libs/core/share`: `BuildAddonWebLink` and `BuildListWebLink` request compact short links (`https://apps.bherville.com/s/:slug`) via the Cloudflare Worker URL shortener service, with automatic graceful fallback to direct URLs when offline or unreachable.
    - `libs/core/buildconfig`: Added shortener endpoints and CDN URL helper methods (`GetShortBaseURL`, `GetShortenEndpoint`).
    - `libs/core/share`: Enhanced `share.Parse` to recognize short links (`/s/:slug` and `/mundus/s/x/:slug`) and resolve their target payloads via the resolution API.
  - **Shared Addon List Import Modal**:
    - Reused `ImportWizardModal` at the root `App.tsx` level so shared addon lists can be previewed, reviewed, and installed regardless of the currently active view or whether any addons are installed yet.
    - Added configurable modal `title`, `subtitle`, and `confirmText` props (e.g., "Shared Addon List", "Install Selected").
    - Integrated `openShareLink` into the Browse view "Direct Install via URL or ID" input and the Installed view actions menu ("Open Shared Link...").
    - Enhanced protocol and argument handling to support `mundus://`, `http://`, and `https://` URIs with quote trimming across CLI invocations and second instance launches.

## 0.38.1

### Patch Changes

- b96be64: Register mundus:// URL protocol scheme in Windows installer (NSIS) and clean up on uninstall.

## 0.38.0

### Minor Changes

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

### Patch Changes

- 39fab6c: Fix addon update check not running/updating on startup and prevent update checks/installs from blocking the queue and freezing the UI

## 0.36.2

### Patch Changes

- Version bump

## 0.36.1

## 0.36.0

### Minor Changes

- d857df6: Added screenshots for addons in the Addon Details Modal:
  - Added `AddonScreenshot` type and metadata structure in backend core.
  - Implemented scraping and 24-hour caching of ESOUI landing page screenshots.
  - Added `AddonScreenshotGallery` component and integrated it into `AddonDetailsModal` with an interactive, responsive thumbnail gallery and in-app Lightbox viewer.
- d857df6: Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

## 0.35.0

### Minor Changes

- 833274d: Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

## 0.34.0

### Minor Changes

- f3462d4: Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

## 0.33.7

### Patch Changes

- d8d7763: Eliminated visible console window popups during the Windows automatic update and NSIS installer setup process while preserving required application shutdown behavior:
  - Updated the NSIS installer script (`tools/installer/mundus.nsi`) to use the `nsExec::Exec` plugin instead of `ExecWait` when running `taskkill` to terminate running instances of `mundus.exe` and `mundus-cli.exe`. This ensures existing application processes are closed silently without popping up a visible DOS/command prompt window prior to overwriting or removing files during installation, upgrade, or uninstallation.
  - Added silent pre-termination of `mundus.exe` and `mundus-cli.exe` to `.onInit` and `un.onInit` installer/uninstaller initialization hooks so processes are cleanly stopped before previous installations are removed or files are replaced.
  - Updated `apps/desktop/updater.go` on Windows to set `CREATE_NO_WINDOW` (`SysProcAttr.HideWindow = true`) when spawning `cmd.exe /c start` to launch `MundusSetup.exe`. This prevents `cmd.exe` from flashing a command prompt window while still ensuring `ShellExecute` correctly triggers the UAC elevation prompt for `MundusSetup.exe`.

## 0.33.6

### Patch Changes

- c6075a4: Added support for custom URL protocol scheme `mundus://` to handle direct addon installations from the web application:
  - Implemented a cross-platform `protocol` package in `core` that registers the `mundus://` protocol handler in the OS (Windows Registry for current user under HKCU; XDG desktop handler and MIME association for Linux).
  - Enabled `SingleInstanceLock` in the Wails desktop backend to handle subsequent scheme invocations by unminimizing/showing the running instance and forwarding deep links via Wails events.
  - Added a `protocol` command group to `mundus-cli` for scriptable manual registration and unregistration.
  - Updated the React desktop frontend to handle both startup launch URIs and runtime `mundus-uri` events, resolving dependencies and initiating addon installations automatically.
  - Upgraded Wails to v2.13.0 across core and desktop backend to align with the latest CLI version.

## 0.33.5

## 0.33.4

### Patch Changes

- 1a6b522: Added support for silent background auto-upgrades on Windows by passing the `/S` flag to `MundusSetup.exe` and implementing a `/RUN` flag in the NSIS installer to automatically restart the application after installation.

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

### Patch Changes

- 19fae97: Add Go telemetry parsing and frontend views (Error Logs, Hook Conflicts tabs) for the new `mundus-reporter` and `mundus-inspector` companion addons.

## 0.32.4

## 0.32.3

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

## 0.32.0

## 0.31.2

### Patch Changes

- 000beab: Optimize the CI pipeline structure and local Go test targets to significantly reduce wall-clock execution times.
  - Integrate `gotestsum` directly into `project.json` test targets for `core`, `cli`, and `desktop-backend` to generate JUnit report XMLs in one pass and avoid running test suites twice.
  - Decouple compilation builds (`build-linux` and `build-windows`) from security scanning jobs to enable concurrent execution.
  - Restructure the stages in `.gitlab-ci.yml` so that SAST and secret scanning run in parallel with the test and lint stages.
  - Implement a dynamic base commit fetch mechanism using shallow clones (`GIT_DEPTH: 1` globally) to eliminate full 400MB checkout overheads on every job.
  - Separate the Go compiler cache from the Nx cache to prevent unnecessary cache invalidation.
  - Enable `interruptible` and pipeline auto-cancellation on new commits.

## 0.31.1

## 0.31.0

### Minor Changes

- 10d4f23: Implement a static JSON registry repository on Backblaze B2 to house addons (like mundus-profiler), adding a Node publishing tool, refactoring the Go Mundus provider backend to fetch over HTTP, and supporting cross-provider dependencies.
- 10d4f23: Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

  ### Architectural & CI/CD Changes
  - **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.
  - **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.
  - **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.

### Patch Changes

- 02ac87c: Add background queue status tracking for addon upgrades, display provider badges, and refine changelog URL parsing.
  - Support `Upgrading` and `Queued` badge and action button states in the addon list when download/reinstall tasks are running.
  - Add reusable `ProviderBadge` to display the addon provider (e.g. `Mundus`, `ESOUI`) in the card and details views.
  - Restrict external changelog links from being displayed for private bucket providers.
  - Improve changelog parser to support changesets-formatted markdown and fallback versions cleanly.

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

### Patch Changes

- 036e40e: Add optional integration with the Ubuntu/Gnome notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.
- fa63736: Add optional integration with the Windows notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.

## 0.30.1

### Patch Changes

- 655e4c2: Add 'Recently Installed' sort option for addons, tracking the local installation timestamp. Also ensure that metadata updates preserve this field, populating it from directory modification times (or current timestamp as fallback) if not already set.

## 0.30.0

## 0.29.2

### Patch Changes

- 8a191c9: Fix the `"invalid ESOUI URL or ID"` error when downloading or updating internal addons with provider-prefixed IDs (like `mundus:profiler`) by centralizing and generalizing the ID extraction logic.

## 0.29.1

## 0.29.0

## 0.28.5

## 0.28.4

### Patch Changes

- d175e0c: Add category dropdown search, resolve category names on backend, and redesign Downloads page into a browse-first Browse Addons page:
  - Expose `GetCategories()` on provider and manager interface.
  - Implement fetching and caching `/categorylist.json` in ESOUI client.
  - Map category IDs to titles on the backend, including conflict addon categories.
  - Dynamically resolve category IDs to titles when loading installed addons in `ListInstalled()`.
  - Expose `GetCategories()` in desktop app backend.
  - Expose new `BrowseAddons(category string)` endpoint in desktop app backend to retrieve the full addon catalog by category.
  - Redesign the frontend downloads view into `BrowseView.tsx` with:
    - Browse-first Empty/Landing state.
    - Interactive category pills quick-filters.
    - Infinite scroll client-side pagination using `IntersectionObserver`.
    - Sort dropdown options (Recently Updated, Name A-Z, Z-A, Author).
    - Collapsible direct install URL/ID input container.
  - Update Sidebar navigation to reference Browse and change the icon to Compass.
  - Cleanly rename the frontend route from `downloads` to `browse`.
  - Point EmptyState instructions on InstalledView to the Browse tab.
- f06defa: - Fix description parsing for addons where the description is missing in `filelist.json` by fetching the full details metadata when opening the AddonDetailsModal.
  - Added `enableAutocomplete` prop to `AutocompleteSearch` and disabled it in `BrowseView`.

## 0.28.3

## 0.28.2

## 0.28.1

### Patch Changes

- 0551f90: API Contract & Queuing enhancements

  ## Changes

  ### Core Library (Queue)
  - Added task types for Remove, Reinstall, ImportAddons, Backup, and Profile operations.

  ### Desktop Backend
  - Replaced synchronous methods (InstallAddon, InstallFromURL, RemoveAddon, RemoveAddons, ReinstallAddon, CreateBackup, RestoreBackup, DeleteBackup, SaveProfile, ApplyProfile, DeleteProfile) with queued asynchronous alternatives.
  - Removed deprecated AutoLinkUnmanaged method.
  - Updated minion import process to use addon manager directly instead of synchronous app method.

  ### Desktop Frontend
  - Updated `addonStore`, `backupStore`, and `profileStore` to route mutating operations through the background queue.
  - Added queue-task-finished listener to `backupStore` and `profileStore` to automatically refresh list views upon operation completion.
  - Preserved card-level loading spinners and page loading states by setting and clearing `isInstalling` and `isOperating` / `loading` states dynamically relative to queue lifecycles.
  - Refactored 17 untyped `(window as any).go` and `(window as any).runtime` calls across `addonStore`, `App.tsx`, `AboutView.tsx`, `GeneralSettings.tsx`, and `AddonDetailsModal.tsx` to use typed Wails-generated TS bindings, securing type safety for IPC calls.
  - Removed redundant `isLoading: true` blocking page loaders on frontend actions (`updateAll`, `ignoreUpdate`, `setAddonEnabled`) to match the non-blocking background queue behavior.

## 0.28.0

### Minor Changes

- 48cf464: Decouple Native Titlebar Styling

  ## Changes

  ### Window Chrome
  - Updated the Go desktop application to apply native dark/light titlebar styling based on base theme configurations rather than custom theme IDs, preventing Go from needing to be aware of custom frontend theme names.

### Patch Changes

- 230a079: Release Change Log

  ## Changes

  ### Release Notes
  - Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.
