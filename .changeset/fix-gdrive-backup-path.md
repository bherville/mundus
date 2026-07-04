---
"desktop-frontend": patch
"core": patch
---

Fix Google Drive cloud backup pathing issues.

- Resolve issue where empty cloud prefix causes backups to be uploaded directly to the drive root folder (the UI will now auto-fill the default prefix 'MundusBackups' on blur).
- Update backend to support folder nesting for Google Drive by splitting paths on `/` and resolving/creating folders recursively.
- Remove backend hardcoded default folder fallback to keep it agnostic to UI configurations.
