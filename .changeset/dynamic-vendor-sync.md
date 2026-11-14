---
"social-worker": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Improvements

- **Dynamic Weekly Vendor Synchronizer**: Automated rotating vendor inventory discovery across all weekly merchants (Adhazabi Aba-daro / The Golden, Zanil Theran / Luxury Furnisher, and Filer Ool / Infinite Archive). Wares now sync dynamically in real time and automatically accommodate expanded stock of any size (such as Whitestrake's Mayhem with 60+ PvP jewelry sets) without requiring manual item cataloging or hardcoded updates. [Help: dashboard-and-vendors#weekly-reset-tracker]
- **Automated Hourly Rotation Scraper**: Cloudflare Worker now executes hourly background synchronizations and on-demand refresh triggers, automatically archiving past rotation cycles and serving up-to-date item pricing, trait metadata, and icons directly to Desktop and CLI clients. [Help: dashboard-and-vendors#weekly-reset-tracker]
