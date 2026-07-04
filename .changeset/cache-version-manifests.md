---
"core": patch
---

Cache remote addon version manifests in `MundusProvider` to eliminate redundant Backblaze B2 HTTP requests when querying detailed addon information.
