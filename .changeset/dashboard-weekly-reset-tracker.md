---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"cli": minor
"core": minor
"social-worker": minor
---

### Features

- **Dashboard Command Center**: Introduced a comprehensive Dashboard page providing an at-a-glance overview of your installed addons, pending updates, active ESO environment, and data protection snapshots. [Help: dashboard-and-vendors#dashboard-overview]
- **Widget-Based Dashboard Customization**: Choose which modular cards to display on your dashboard (Addon Inventory, Active Environment, Data Protection, and Weekly Reset Tracker) or reset back to default recommendations. [Help: dashboard-and-vendors#customizing-visible-cards]
- **Configurable Starting Page**: Choose your preferred landing page when launching Mundus, including the new Dashboard, My Addons, Browse Catalog, Impact Analysis, Backups, or Profiles. [Help: dashboard-and-vendors#choosing-your-starting-page]
- **First-Run Starting Page Prompt**: When first installing or updating to a version with the new Dashboard, players who have not yet seen the dashboard are greeted with an onboarding prompt to select their desired starting landing page. [Help: dashboard-and-vendors#choosing-your-starting-page]
- **Weekly Reset Tracker**: View rotating weekly inventories, vendor locations, and live-ticking reset countdowns for Cyrodiil's Golden Vendor (Adhazabi Aba-daro), Luxury Furnisher (Zanil Theran), Filer Ool (Infinite Archive), Imperial City Tel Var Merchant, and Chronicler Firandil (Scholarium Script Vendor). [Help: dashboard-and-vendors#weekly-reset-tracker]
- **Vendor Watchlist & System Alerts**: Star desired monster helms, jewelry sets, or scribing scripts to receive desktop notifications and sidebar alerts whenever they appear in a weekly rotation. [Help: dashboard-and-vendors#item-watchlist-and-notifications]
- **Privacy Framework Integration (`weekly_vendors`)**: Full privacy governance for all weekly vendor network requests, featuring transport-level blocking when opted out, upgrade consent prompts, and clean UI gating. [Help: dashboard-and-vendors#privacy-and-opt-out-controls]
- **CLI Parity (`mundus-cli vendors`)**: Added full command line support for `mundus-cli vendors list`, `mundus-cli vendors status`, `mundus-cli vendors history`, and `mundus-cli vendors watch`. [Help: dashboard-and-vendors#cli-usage]

### Improvements

- **Navigation & Sidebar Polish**: Added a dedicated Dashboard link to the main navigation menu with real-time watchlist match indicators.
- **Standalone Go Library (`libs/esovendors`)**: Modularized weekly reset schedules and vendor retrieval logic into a reusable library with zero external dependencies.

### Documentation & Help

- **Dashboard & Weekly Reset Guide**: Added a complete documentation guide in the in-app Help Center covering vendor locations, schedules, watchlist configuration, and CLI commands. [Help: dashboard-and-vendors#overview]
