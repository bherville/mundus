---
"mundus": patch
---

Added a system-wide Catalog Cache wrapper around the addon provider backend.
- Introduced `GetCatalog()` method to the `AddonProvider` interface.
- Implemented `GetCatalog()` on all provider implementations (ESOUI, Mundus, Composite).
- Created a generic `CatalogCache` decorator provider that caches the full catalog in memory based on a configurable TTL.
- Added a `catalog_cache_ttl` configuration parameter (defaulting to 1 hour/3600 seconds) in `store.Config`.
- Wrapped the composite provider with `CatalogCache` in the desktop application initialization in `app.go`.
