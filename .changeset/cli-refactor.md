---
"mundus": patch
---

### Architectural Overhaul: Go Workspace Monorepo & CLI Extraction

This release introduces a major architectural restructuring of the backend, transitioning the codebase into a robust Go Workspace (`go.work`) monorepo. 

**Key Changes:**

1. **Independent CLI Executable (`apps/cli`)**
   - Extracted the headless CLI functionality from the Wails UI runtime.
   - The CLI is now an independent peer project powered by Cobra and Viper.
   - It supports listing, installing, searching, and managing backups entirely from the terminal, with options for JSON/YAML/Table output formats (`--output`).

2. **Core Logic Extraction (`libs/core`)**
   - Decoupled all shared business logic (`manager`, `store`, `backup`, `profile`, `provider`, `esoui`) from the `apps/desktop/internal` namespace.
   - Shifted these packages into a standalone, versionable Go module: `libs/core`.
   - The Wails Desktop UI now imports from `github.com/mundus-app/mundus/libs/core`, drastically reducing its footprint and isolating GUI concerns from core functionality.

3. **CI/CD Pipeline & Nx Enhancements**
   - Updated GitHub Action workflows (`pr.yml` and `release.yml`) to cleanly cross-compile both the Wails UI and the CLI binaries simultaneously using dynamic matrix strategies.
   - Wired up Nx `project.json` configurations (`windows-amd64`, `linux-amd64`, `linux-arm64`) across `apps/desktop` and `apps/cli` to support seamless, unified build execution and checksum generation across both applications.
