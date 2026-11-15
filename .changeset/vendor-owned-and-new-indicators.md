---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Owned Item Detection**: Weekly vendor cards now detect whether you already own, have learned, or have collected an item in your Stickerbook by automatically scanning local `SavedVariables` (*Inventory Insight*, *Character Knowledge*, and *Item Set Browser*). [Help: dashboard-and-vendors#filtering--historical-rotations]
- **Manual Ownership Toggles**: One-click manual toggle allows you to mark or unmark any vendor item as owned or unowned directly from its card or within its slide-down drawer.
- **Unowned Only Filter**: Quick filter toggle added to the persistent toolbar across both Current Inventory and Archive tabs to instantly narrow down stock to items you still need.
- **Vendor Debut & New in ESO Badges**: Items making their first appearance in a vendor's rotation history receive a distinctive `★ Vendor Debut` badge, and items introduced in recent game updates receive a `New in ESO` badge.
- **Vendor Appearance History**: The slide-down item drawer now displays total historical appearances and the date the item was last sold by that vendor.
- **CLI Commands & Flags**: Added `--unowned-only` flag to `mundus-cli vendors list` alongside `mundus-cli vendors own <name>` and `mundus-cli vendors unown <name>` subcommands. [Help: cli-reference#vendors]
