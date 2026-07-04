---
"core": minor
"cli": minor
"desktop-backend": minor
"tools": minor
---

Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

### Architectural & CI/CD Changes
- **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.
- **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.
- **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.
