---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Hide Inactive Profile Character Scopes**: Hide or disable deleted and retired ESO character scopes directly from **Manage Linked Characters**, the **Scope Selector** dropdown, **Manage Characters & Scopes**, or the CLI (`mundus-cli profiles hide-scope` / `unhide-scope` / `scopes`). [Help: scopes-and-profiles#character-linking]
- **Unassigned Character Scope Management**: Surface legacy or orphaned character entries from `AddOnSettings.txt` that no longer match an account in `ZO_Ingame.lua` so they can be hidden or linked like any other character. [Help: scopes-and-profiles#account-management]

### Fixes

- **Accurate Active Character Counts on Profiles**: Hidden character scopes are now excluded from profile linked-character counts, **Select All** character linking, and account-wide addon syncing so deleted characters no longer inflate your active character count.
