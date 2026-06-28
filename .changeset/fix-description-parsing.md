---
"desktop-frontend": patch
"desktop-backend": patch
---

- Fix description parsing for addons where the description is missing in `filelist.json` by fetching the full details metadata when opening the AddonDetailsModal.
- Added `enableAutocomplete` prop to `AutocompleteSearch` and disabled it in `BrowseView`.
