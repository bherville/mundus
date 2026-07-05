---
"core": minor
---

# Separate Disk Cache Directories per Provider

Reorganize provider-specific disk cache files to follow a modular, separated directory structure under the main application config path:

- **Modular Cache Location**: Move all cache files for the ESOUI provider from the legacy path `<configDir>/mundus/` to a structured directory at `<configDir>/Mundus/providers/esoui/cache/`. This contains `filelist.json`, `categorylist.json`, and the `details/` subdirectory.
- **Provider Cache Utility Helpers**: Add `GetProviderCacheDir(providerName)` and `ClearProviderCacheDir(providerName)` utility functions to the core `provider` package to establish a clean standard for future addon provider implementations.
- **Legacy Cache Deletion**: Automatically delete stale files and clean up the empty legacy `<configDir>/mundus/` directory upon initialization of the ESOUI client to free disk space and avoid redundant files.
