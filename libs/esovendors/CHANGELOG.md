# esovendors

## 0.2.0

### Minor Changes

### Features

- **Weekly Reset Tracker (The Golden's Assistant)**: Added tracking support for **Dalvin Lindres (The Golden's Assistant)** alongside The Golden in Cyrodiil, including live weekly scraping of overflow PvP jewelry stock, historical rotation appearances, Desktop Dashboard & CLI filtering (`golden_assistant`), and weekend reset countdowns. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.1.1

### Patch Changes

### Fixes

- **Weekly Vendor Inventory**: Expanded the Golden Vendor inventory to include the full catalog of legendary Whitestrake's Mayhem Alliance War rings and monster sets.
- **Vendor Feed Routing**: Corrected feed server routes in the Cloudflare Worker to serve live and historical vendor rotations without 404 errors.
- **Offline Reliability**: Added built-in baseline vendor rotations and graceful fallbacks when offline or loading archives.
