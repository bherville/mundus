---
"desktop-backend": patch
"desktop-frontend": patch
"core": patch
"tools": patch
---

# Migration to Cloudflare CDN & Automated Cache Purging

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
