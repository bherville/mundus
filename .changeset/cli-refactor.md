---
"mundus": minor
---

### Architectural Overhaul: Go Workspace Monorepo & CLI Extraction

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
   - The Wails Desktop UI now imports from `github.com/mundus-app/mundus/libs/core`, drastically reducing its footprint and isolating GUI concerns from core functionality.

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
