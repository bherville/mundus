---
"core": patch
---

Fix persistent out-of-date addon status after upgrade by bypassing the 24-hour disk cache in `GetDetails()` if the cached details are stale compared to `filelist.json`. Ensure manual clicks of the "Check Updates" button invalidate all on-disk metadata caches (`filelist.json`, `categorylist.json`, and `details/`) to force a clean update check.
