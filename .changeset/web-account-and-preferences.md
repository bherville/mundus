---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Web Account Sign-In & Synced Preferences**: Sign in with Google or GitLab on the Mundus web portal (`apps.bherville.com/mundus/`) and the Weekly Vendors tracker (`apps.bherville.com/mundus/vendors/`) using your Mundus Account.
- **Weekly Vendors Local Timezone**: Added an interactive timezone and `12h` / `24h` clock format selector to the Weekly Vendors page with browser auto-detection, local storage fallback when signed out, and automatic cloud sync when signed in.
- **Desktop & CLI Synced Preferences**: Added **Synced Web Preferences** controls in **Settings -> Account & Sync** and `mundus-cli account prefs get|set` commands so your timezone and clock format stay in sync across Desktop, Web, and CLI. [Help: mundus-account#synced-preferences]
