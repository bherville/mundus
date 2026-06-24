---
"mundus": patch
---

Fixed Versioning

## Fixes

* Version Synchronization: I added a custom Node.js script into the determine-version job that explicitly injects the newly calculated APP_VERSION into wails.json, apps/cli/versioninfo.json, and apps/desktop/frontend/package.json.
* Artifact Chaining: I updated the artifacts:paths in determine-version to include these modified configuration files, ensuring that the build jobs receive the new versions before they begin the compilation process.
* Dependency Gating: I added needs: - job: determine-version to the build jobs, forcing them to wait for the version bump and config sync to finish before starting their work, preventing race conditions.
* Release Loop Prevention: I updated the release job to include the same sync logic, ensuring that when the CI bot commits the version bump back to the repository, those non-JS files are also correctly updated and committed, preventing future desyncs.
