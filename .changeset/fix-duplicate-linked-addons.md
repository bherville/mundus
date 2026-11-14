---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Features

- **Unlink Addon**: Added a dedicated "Unlink Addon" action to the addon card action menu, Addon Details Modal, and CLI (`mundus-cli unlink <folder-or-id>`). This allows players to cleanly unlink any mistakenly linked addon back to an unmanaged local addon in one click without affecting other addons. [Help: managing-addons#unmanaged-and-conflicts]

### Fixes

- **Duplicate Linked Addon Deduplication**: Added automatic self-healing deduplication when multiple local folders claim the same catalog addon ID. The primary canonical folder retains its managed status while secondary or companion folders automatically have duplicate metadata removed and revert to unmanaged state. [Help: managing-addons#unmanaged-and-conflicts]
- **Archive Directory Validation During Auto-Linking**: `AutoLinkUnmanaged` and `AnalyzeUnmanaged` now verify ESOUI top-level archive directories (`UIDir`), preventing unrelated companion or scanner addons from falsely matching catalog entries whose archives extract different folders.
- **Update Version Equality Check**: Addons whose installed version matches the latest remote version no longer display a false "Update Available" banner or update comparison (`vX → vX`).
- **Minion Import Primary Directory Gating**: Importing addon configurations from Minion now links only the primary folder of multi-folder addons instead of linking all sub-directories to the same addon ID.
