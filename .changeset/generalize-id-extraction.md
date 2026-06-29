---
"core": patch
"desktop-backend": patch
"cli": patch
---

Fix the `"invalid ESOUI URL or ID"` error when downloading or updating internal addons with provider-prefixed IDs (like `mundus:profiler`) by centralizing and generalizing the ID extraction logic.
