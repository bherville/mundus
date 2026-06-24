---
"mundus": patch
---

Binary Versioning Fix

## Fixes
* Target the Workspace: I have updated all the version queries to explicitly read from apps/desktop/package.json instead of the root.
* Nuke the Cache: I added NX_SKIP_NX_CACHE: "true" to your build jobs. This guarantees that when Wails compiles the Go binary and triggers your frontend build, Nx won't sneakily serve up a cached UI bundle that still has the old version hardcoded into it.