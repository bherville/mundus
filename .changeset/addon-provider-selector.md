---
"mundus": minor
---

### Minor Changes

- **Backend**: Exposed a list of available addon providers (ESOUI, Mundus) to the UI. Repurposed `active_backend` configuration as the default provider backend (defaulting to ESOUI). Refactored `AddonProvider`, `AddonManager`, and `CatalogCache` signatures to accept a strongly-typed `domain.ProviderInfo` object instead of a raw provider ID string.
- **Frontend**: Added a provider selector dropdown to the "Browse Addons" page. The selected provider updates the categories and search/catalog queries dynamically, allowing the user to search either ESOUI or internal Mundus catalogs specifically. Updated frontend state and components (e.g. `addonStore.ts` and `DependencyConfirmModal.tsx`) to pass the new `domain.ProviderInfo` objects.

