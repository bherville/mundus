---
"core": patch
"desktop-backend": patch
"desktop-frontend": patch
---

Add category dropdown search and resolve category names on backend:
- Expose `GetCategories()` on provider and manager interface.
- Implement fetching and caching `/categorylist.json` in ESOUI client.
- Map category IDs to titles on the backend, including conflict addon categories.
- Dynamically resolve category IDs to titles when loading installed addons in `ListInstalled()`.
- Expose `GetCategories()` in desktop app backend.
- Implement category dropdown UI in `DownloadsView.tsx` and filter results.
