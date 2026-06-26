---
"desktop-frontend": patch
---

Added: Support for opening the AddonDetailsModal by clicking on addon cards inside the Downloads catalog search results.
- Destructured `setActiveAddonDetails` in `DownloadsView` from `useAddonStore`.
- Passed the `onClick` handler to the `AddonCard` component inside `DownloadsView`.
