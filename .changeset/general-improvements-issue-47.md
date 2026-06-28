---
"core": patch
"desktop-frontend": patch
---

General improvements from Issue 47:
- Token-based substring matching for catalog search to allow multi-word fuzzy searches (e.g. searching "lib map" matches "LibMapPing").
- Enhanced bundled dependency resolution in zip extraction to support Windows path separators and nested wrapper directories.
- Visual loading and dimming state for the AddonCard during enable/disable toggle actions.
- Automatically skip the dependency confirmation modal if all resolved dependencies are already installed.
- Clicking the active sidebar navigation item now smoothly scrolls the main view back to the top.
