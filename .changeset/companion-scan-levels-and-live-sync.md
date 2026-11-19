---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Features

- **Companion Levels & Gear Quality on Paper-Doll**: Companion Combat Level (`Level X / 20`, with a `Max` badge at Lv 20) now appears across the Active Companion banner, every companion roster card, and the Companion Gear Paper-Doll header and center card, alongside per-slot item quality badges (`Fine`, `Superior`, `Epic`). [Help: characters#companions]
- **Live SavedVariables Auto-Refresh**: Mundus Desktop now watches `MundusAdvisor.lua` directly and refreshes the Characters view automatically as soon as ESO saves updated character or companion snapshots to disk.

### Improvements

- **Account-Wide Companion Level & Gear Sync**: Improved SavedVariables parsing so companion level-ups and newer gear upgrades (even with the same number of equipped slots) propagate across all unlocked characters on your account, including companions unlocked on the account whose character quest is still pending.
