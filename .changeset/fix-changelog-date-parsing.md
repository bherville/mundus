---
"desktop-frontend": patch
---

Fix parsing of ESOUI changelog version headers that use flexible date separators (spaces, slashes, dots) or alternative layouts (e.g. `YYYY MM/DD` format used by addon LarvalTear / info4485), ensuring the UI properly splits the changelog into discrete version entries.
