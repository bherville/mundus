---
"desktop-frontend": patch
"desktop-backend": patch
"cli": patch
"core": patch
"social-worker": patch
"esovendors": patch
---

### Fixes

- **Weekly Vendor Inventory**: Expanded the Golden Vendor inventory to include the full catalog of legendary Whitestrake's Mayhem Alliance War rings and monster sets.
- **Vendor Feed Routing**: Corrected feed server routes in the Cloudflare Worker to serve live and historical vendor rotations without 404 errors.
- **Offline Reliability**: Added built-in baseline vendor rotations and graceful fallbacks when offline or loading archives.
