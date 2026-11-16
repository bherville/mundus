---
"social-worker": minor
---

### Features

- **Extended Weekly Vendor Coverage**: Added live weekly inventory tracking for the Imperial City **Tel Var Equipment Merchant** and **Chronicler Firandil** (Scholarium Script Merchant) alongside the existing weekend and Infinite Archive vendors.
- **Pluggable Vendor Data Sources**: Weekly vendor data sources can now be inspected, refreshed individually, or enabled and disabled cleanly by administrators, with automatic fallback to curated baseline data when live sources are unavailable.
- **Public Weekly Vendors Web Proxy**: Added routing support to serve the public Weekly Vendors web view directly at `https://apps.bherville.com/mundus/vendors` without disrupting existing desktop and CLI feeds.
