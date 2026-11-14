---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Features

- **Source Filtering in My Addons**: Added an "All Sources" dropdown filter to the My Addons view, enabling instant filtering between ESOUI, Mundus, and Unmanaged addons.
- **Search Syntax Aliases**: Added `source:` and `src:` tag aliases for `provider:` (e.g. `source:mundus`, `source:esoui`, `source:bherville`) across search queries and autocomplete suggestions. [Help: managing-addons#installed-addons]

### Fixes

- **Mundus Companion Addon Linking**: Resolved an issue where Mundus companion addons (Mundus Inspector, Mundus Profiler, and Mundus Reporter) were mistakenly flagged with folder collisions or listed under unknown creators. Official Mundus companion addons now automatically self-heal their metadata, display creator `Bherville`, and properly link to the Mundus catalog. [Help: managing-addons#unmanaged-and-conflicts]
- **Manifest Metadata Preservation**: Ensured author, version, and description metadata from local ESO addon manifests are always preserved and backfilled when unmanaged conflicts or local links are analyzed.
