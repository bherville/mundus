---
"mundus": patch
---

Fix the desktop binary embedding a stale application version. The Nx `build`
target for `apps/desktop` overrode its `inputs` with a `.go`-only set, so a
version bump that only touched `wails.json` did not invalidate the Nx cache.
The cached binary kept the old embedded `wails.json`, so `GetVersion()` (used
by both the About view and the app update-detection comparison) and the Windows
file-details resource reported the previous version.

- Add `wails.json`, `build/windows/info.json`, and the `APP_VERSION` env var to
  the desktop `build` Nx `inputs` so a version change busts the cache.
- Export `APP_VERSION` in `build-linux.sh`/`build-windows.sh` so local builds
  also invalidate the cache.
- Sync the CLI `versioninfo.json` `FixedFileInfo` (not just `StringFileInfo`)
  in CI, and correct the stale committed `FixedFileInfo` patch number, so the
  Windows binary "File version" details match the release version.
