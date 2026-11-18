---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Mundus Advisor Inventory Ownership**: Mundus now reads saved scan data from the Mundus Advisor addon (`MundusAdvisor.lua`)—including character bags, banks, craft bag, house storage, collectibles, achievements, and Scribing unlocks—to show **In Bags**, **Collected**, and **Learned** ownership badges on Weekly Vendor items. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]
- **In-Game Weekly Reset Data Sync**: Added automatic export of live Weekly Vendor rotations to `Data/WeeklyResetOverride.lua` for Mundus Advisor's `weekly-reset` module whenever vendor data refreshes, along with a **Mundus Advisor Local Data Sync** toggle in **Settings &rarr; General** and the `mundus-cli vendors export-advisor` command. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]

### Fixes

- **Script Vendor Ownership Detection**: Fixed an issue where Grimoires and Bound Focus, Signature, and Affix Scripts sold by Chronicler Firandil and Filer Ool remained marked as **Unowned** even after characters learned them. Mundus now matches Scribing prefixes, ESO Grimoire unlock achievements, Class Mastery achievements, and Script Mastery achievements accurately, while preventing unrelated achievements or crafting materials from triggering false ownership matches. [Help: dashboard-and-vendors#weekly-reset-tracker]

### Documentation & Help

- **Weekly Vendors & Advisor Guide**: Updated the Dashboard and Weekly Vendors help guide and CLI reference with Mundus Advisor inventory integration and local sync instructions.
