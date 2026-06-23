# @wailsapp/runtime

## 2.0.5

### Patch Changes

- d685782: Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  ## Added
  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

  ## Fixed
  - **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed

## 2.0.4

### Patch Changes

- d685782: Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

## 2.0.3

### Patch Changes

- b021574: Fixed Tests Command

## 2.0.2

### Patch Changes

- 943c750: Testing release pipeline

## 2.0.1

### Patch Changes

- 42f47ce: Fixed Build Flow
