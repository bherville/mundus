---
"mundus": patch
---

### Patch Changes

- **Backend**: Added a `ProviderName` field to addon metadata to track the origin of the addon (e.g. "esoui", "mundus").
- **Frontend**: Updated `AddonDetailsModal` and `AddonCard` to conditionally render external ESOUI links only when the addon is provided by ESOUI. This prevents broken links and confusing UI for internal addons like `mundus:profiler`.
