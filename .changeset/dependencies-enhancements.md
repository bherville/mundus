---
"mundus": minor
"desktop-frontend": minor
---

Enhanced dependency handling for Mundus ESO Addon Manager:
- Fixed backend dependency detection in `store.go` to distinguish between top-level installed addon folders and nested/bundled subfolders. Satisfied top-level dependencies are now retained in the metadata instead of being completely filtered out, which fixes the broken dependency graph relationships.
- Implemented `GetAddonDetails` in the backend (`manager.go` and `app.go`) to download addon zip archives and extract/parse manifest files directly in memory without extracting them to disk.
- Created `DependencyConfirmModal` React component using HeadlessUI to display missing and satisfied dependencies before installing.
- Integrated the dependency check and confirmation dialog flow into both catalog search result installations and direct URL/ID installations in `DownloadsView.tsx`.
