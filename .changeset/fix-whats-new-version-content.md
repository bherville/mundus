---
"mundus": patch
"desktop-backend": patch
"desktop-frontend": patch
---

### Fixes

- **What's New Content**: Fixed What's New release highlights displaying notes from the previous version rather than the newly installed version. The CI pipeline now propagates generated changelogs to compilation jobs, synthesizes pending changesets during builds, synchronizes release notes across packages, and prevents the frontend parser from showing stale previous releases when skipping or upgrading versions.
