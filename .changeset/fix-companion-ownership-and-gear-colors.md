---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
"cli": patch
---

### Fixes

- **Per-Character Companion Ownership**: Fixed companion scanning so each character accurately reports only the companions they personally own (`Owned` vs. `Not Owned`), preventing account-wide collectibles or another character's gear and level from appearing on characters that have not unlocked those companions. [Help: characters#companions]
- **Unscanned Companion Status**: Characters without a companion scan remain clearly labeled as unscanned instead of displaying misleading `0/8` ownership totals. [Help: characters#companions]

### Improvements

- **Unified Companion & Character Gear Quality Colors**: Companion gear slots now share the exact same ESO item quality color palette as your character's Gear Paper-Doll (**Fine / Green**, **Superior / Blue**, **Epic / Purple**, and **Legendary / Gold**), while armor weight (**Light**, **Medium**, **Heavy**) and gear type appear as neutral tags. [Help: characters#companions]
