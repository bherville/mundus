---
"mundus": patch
"core": patch
"cli": patch
"desktop-backend": patch
"desktop-frontend": patch
---

### Fixes

- **Mundus Addon Update Detection**: Added automatic companion recognition for **Mundus Advisor** when installed without metadata, normalized addon identifier lookups, switched update comparisons to semver-aware version checks so older versions never trigger false updates, and bypassed stale CDN edge caches when explicitly checking for addon updates.
