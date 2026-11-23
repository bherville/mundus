---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Fixes

- **False-Positive Lua Error Filtering**: Automatically filter out `LibDebugLogger`'s harmless `TimeSync.lua` (`Time Sync`) startup calibration error from Error Logs, Diagnostics exports, and CLI reports so only genuine addon issues are shown. [Help: troubleshooting-and-performance#error-logs]
