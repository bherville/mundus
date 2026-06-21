This Merge Request implements automatic app updates by utilizing GitLab Pages to host a `latest-version.json` file and adds update checking capabilities to the Mundus desktop application.

Closes #13

## Comprehensive Overview of Changes

### Frontend Changes
- **`apps/desktop/frontend/src/components/UpdateBanner.tsx` (NEW)**: Created a new `UpdateBanner` React component that elegantly displays the newly detected version, along with its release notes. It provides users with clear actions to either "Update Now" or "Remind Me Later", managing its own loading states during the update process.
- **`apps/desktop/frontend/src/App.tsx`**: Injected the application update check into the main React layout. Upon startup, the app asynchronously checks for a new version from the backend. If found, it seamlessly renders the `UpdateBanner` above the application's layout.

### Backend Changes
- **`apps/desktop/updater.go` (NEW)**: Implemented the core update logic.
  - `CheckForAppUpdates()`: Performs an HTTP request to `https://bherville.gitlab.io/mundus/latest-version.json` and parses the available updates. It compares the remote version against the local version using `semver`.
  - `ApplyAppUpdate()`: Handles platform-specific execution. On Windows, it cleanly downloads the new `MundusSetup.exe` to a temporary directory, validates the SHA256 checksum to ensure payload integrity, launches the installer, and safely triggers an `os.Exit(0)`. On Linux, it falls back to a safe implementation by opening the user's default browser to the corresponding GitLab release downloads page.
- **`apps/desktop/app.go`**: Registered the new updater methods (`CheckForAppUpdates` and `ApplyAppUpdate`) into the core Wails `App` struct so that they are exposed and securely callable by the frontend.

### CI/CD & Build Pipeline Changes
- **`tools/semantic-release-update-json.js` (NEW)**: Engineered a local `semantic-release` plugin that hooks into the release lifecycle. It captures the newly minted version, formatting the release notes, and pulling in the actual SHA256 checksums from the built Linux/Windows binaries inside `apps/desktop/build/bin/`. This data is cleanly written to `public/latest-version.json`.
- **`release.config.js`**: Registered the new local plugin to ensure `latest-version.json` is generated directly before the GitLab release is finalized.
- **`.gitlab-ci.yml`**: Refactored the `release` job to expose the `public` directory as a pipeline artifact. A new `pages` job was appended in the `.post` stage. This native `pages` job ingests the `public` artifact and pushes it to GitLab Pages, exposing the version metadata globally.

## Impact on System
- Provides seamless, self-updating functionality for Windows users, eliminating the need for manual redeployments or downloads.
- Streamlines the CI/CD release workflow by auto-generating the updater manifests alongside standard semantic-release pipelines.
