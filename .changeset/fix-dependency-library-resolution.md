---
"core": patch
"desktop-backend": patch
"desktop-frontend": patch
---

### Fixes

- **Dependency Resolution**: Fixed exact-match addon library dependencies (e.g. `LibNotification`) resolving to unrelated fuzzy-matched addons (e.g. `Zolan's Chat Notifications`). `SearchDependency` now includes exact matches in `Results` instead of breaking early, prioritizes `UIDir` and category 53 (Libraries), filters out non-library false positives for `Lib*` searches, and preserves the requested dependency name in the desktop resolution modal.
