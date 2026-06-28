---
"desktop-frontend": patch
---

Add lazy description fetching to `AddonCard` to ensure descriptions are displayed. 
Previously, the catalog filelist (`filelist.json`) omitted descriptions for size optimization, and addons installed prior to backend caching updates stored blank descriptions in `mundus.json`. 
To fix this, `AddonCard` now detects when the description is empty and triggers `GetAddonDetails` to retrieve and cache the description, formatting it as a clean two-line summary.

