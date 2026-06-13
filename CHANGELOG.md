# mundus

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
