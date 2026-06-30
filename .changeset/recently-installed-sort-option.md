---
"core": patch
"desktop-backend": patch
"desktop-frontend": patch
---

Add 'Recently Installed' sort option for addons, tracking the local installation timestamp. Also ensure that metadata updates preserve this field, populating it from directory modification times (or current timestamp as fallback) if not already set.
