---
"desktop-frontend": patch
---

Added clickable dependency lists in the UI:
- Converted "Depends On" and "Required By" addon lists within the `AddonCard` dependency visualization into interactive, clickable buttons.
- Clicking a dependency resolves it: if it is already installed, it instantly opens the `AddonDetailsModal`. If it is not installed, it queries the ESOUI catalog to resolve the ID, fetches the details, and shows them inside the `AddonDetailsModal`, using `toast.promise` to provide smooth loading and error states.
