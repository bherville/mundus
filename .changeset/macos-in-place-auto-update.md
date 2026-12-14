---
"mundus": patch
"desktop-backend": patch
---

### Improvements

- **In-Place macOS Auto-Updates**: Updating Mundus on macOS now downloads the verified release archive, checks its SHA-256 checksum, replaces `Mundus.app` in place, and relaunches automatically (falling back to a browser download if installed in a read-only location).
