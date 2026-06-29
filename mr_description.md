This Merge Request refactors the internal addon pipeline and Go backend provider in Mundus to be completely generic. This allows the workspace to support an arbitrary number of internally managed addons in a data-driven way, automatically syncing versions, embedding assets, packaging releases, and generating SHA256 checksums without manual backend or tooling modifications.

---

## Comprehensive Overview of Changes

### Tooling & Release Automation
- **Addon Identification flag:** Added `"mundusAddon": true` to `apps/mundus-profiler/package.json` to declaratively designate it as an internal addon.
- **Dynamic Version Synchronizer (`tools/sync-addon-versions.js`)**: Replaces the hardcoded `sync-profiler-version.js`. It scans `apps/` for directories flagged with `"mundusAddon": true`, matches them with their corresponding `.txt` ESO manifest, and updates the `## Version:` field during Changeset releases.
- **Build-Time Embed Generator (`tools/copy-addons-to-embed.js`)**: Dynamically copies all internal addons to `libs/core/provider/mundus/embed_addons` during `go generate`, stripping out `package.json` to prevent Nx project graph collisions.
- **Release Packaging Utility (`tools/build-addon-zips.go`)**: A new portable Go script that bundles flagged addons into `.zip` archives format-compliant for ESO (files placed under a root folder matching the manifest name) and produces a `.sha256` checksum file.
- **CI/CD Pipeline Integration (`.gitlab-ci.yml`)**: Updated the `release` job to package internal addons using `build-addon-zips.go` and include the generated `.zip` and `.sha256` files as GitLab release assets.

### Backend Changes (`libs/core/provider/mundus`)
- **Dynamic Addon Provider (`mundus.go`)**: Completely removed hardcoded `mundus:profiler` logic. 
  - Scans `embed_addons/` directories at startup.
  - Dynamically parses the ESO manifest (`.txt` file) using regex to extract metadata (Title, Author, Version, Description).
  - Lazily fetches the local `CHANGELOG.md` for release notes.
  - Serves all provider methods (`GetAddon`, `Search`, `Download`, `GetCatalog`, `GetUpdates`, etc.) using a registry populated from the scanner.
- **Backwards Compatibility:** Added logic to strip the `mundus-` prefix from directories (e.g. `mundus-profiler` -> `mundus:profiler`) when mapping IDs to prevent breaking users' existing local installations.

### Documentation
- **New Guide (`docs/internal-addons.md`)**: A detailed guide in the root `/docs` folder that documents the step-by-step process of creating, configuring, versioning, and releasing new internal addons.

---

## Context and Rationale
- **Decoupled Architecture:** Hardcoding provider details like `"mundus:profiler"` makes scaling difficult. Moving to a directory-scanner approach makes adding new addons completely plug-and-play.
- **Zero-Dependency Packaging:** Writing the packaging utility in Go avoids introducing heavy Node.js zip dependencies (like `adm-zip` or `archiver`) to the root workspace.

---

## Verification Plan

### Automated Tests
- Updated `mundus_test.go` to adapt to the new dynamic loading and ID parsing behavior.
- Verified test suite passes successfully:
  ```bash
  go test ./...
  ```

### Manual Verification
- Verified `go run tools/build-addon-zips.go` successfully builds `mundus-addon-mundus-profiler-v1.1.0.zip` and its corresponding checksum.
- Verified files in the ZIP are correctly wrapped in a `!MundusProfiler` directory and that `package.json` is successfully excluded.
