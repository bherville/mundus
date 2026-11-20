---
"mundus": patch
"core": patch
"desktop-backend": patch
"desktop-frontend": patch
---

### Fixes

- **Hidden Character & Account Scopes**: Fixed an issue where hiding inactive characters or accounts in **Manage ESO Accounts & Characters** did not persist across app restarts, settings changes, or Mundus updates. [Help: scopes-and-profiles#account-management]
- **Multi-Context Scope Visibility**: Preserved hidden scope selections from other game contexts (such as PTS or Live) and kept account-level hiding separate from individual character visibility when updating account settings.
