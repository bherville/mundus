---
"mundus": patch
"desktop-frontend": patch
"@wailsapp/runtime": patch
---

Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

## Added

- **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
- **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
- **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
- **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
- **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

## Fixed

- **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed