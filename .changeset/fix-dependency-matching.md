---
"desktop-frontend": patch
---

Fixed: Resolved dependency lookup failure when clicking an installed addon like HodorReflexes from the dependency list.
- Improved dependency matching logic in `AddonCard` to look up installed addons by folder name, manifest name, metadata name, or ID case-insensitively.
- Passed the complete `installedAddon` object to the active details state so that it correctly preserves local installation path details.
