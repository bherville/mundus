---
"mundus": patch
"desktop-frontend": patch
---

Added an "Update Metadata" option to the My Addons page hamburger menu:
- Exposed backend `UpdateAllMetadata` to fetch current addon metadata from the catalog and rewrite local `mundus.json` files without touching addon directory files.
- Added frontend store action `updateAllMetadata` to invoke the backend and trigger an installed addon list refresh.
- Added an "Update Metadata" menu item in `InstalledView`'s action dropdown with toast notifications for success and error feedback.
