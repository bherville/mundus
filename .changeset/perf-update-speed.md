---
"desktop": patch
"cli": patch
"core": minor
---

perf: optimize addon update checks and resolve UI freeze

### Update Checking Optimizations

- **API Migration**: Migrated ESOUI update checking from HTML scraping to the official JSON API (`api.mmoui.com/v3`).
- **Caching**: Implemented in-memory caching for the 2.4MB API file list.
- **Speed**: Removed hard-coded sleep delays from the CLI and Desktop update loops, as network delays are no longer necessary.
- **Force Update**: Added force-update functionality with a cache clearing interface (`--force` in CLI, `force` arg in UI).
- **Stability**: Implemented IPC event throttling (max 10fps) in the queue manager to resolve React UI freezes caused by high-throughput synchronous progress emissions.
