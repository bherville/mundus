---
"mundus": patch
---

Fix addon update detection discrepancy where Mundus reported completely different addons needing updates than Minion due to bugs in version comparison. Also fixed a CI build failure on Windows runners by using cross-platform environment variables.
