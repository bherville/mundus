---
"mundus": minor
"core": minor
"desktop-backend": minor
"desktop-frontend": minor
"cli": minor
---

### Features

- **Character Role & Environment Dropdowns**: Added single-select **Role** (`None`, `DPS`, `Healer`, `Tank`) and **Environment** (`None`, `PvE`, `PvP`) dropdowns inside the **Characters** view along with roster card badges and Role/Environment/Unassigned filters so you can organize and filter your characters at a glance. [Help: characters#roles-environments-and-auto-switch]
- **Optional Automatic Profile Switching**: Added an off-by-default **Auto-Switch** configuration dialog in **Characters** to map Role+Environment combinations, Role fallbacks, or Environment fallbacks to saved addon profiles, applying changes strictly to the updated character's scope without touching other characters. [Help: characters#roles-environments-and-auto-switch]
- **Character Tagging & Auto-Switch CLI Parity**: Added `--role` and `--environment` filters and columns to `mundus-cli characters list`, `mundus-cli characters tag`, and `mundus-cli characters auto-switch` (`status`, `enable`, `disable`, `map`, `clear`) commands. [Help: characters#cli]
