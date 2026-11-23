---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": patch
"core": patch
---

### Features

- **Collapsible Settings Navigation & Subpages**: Reorganized Settings into collapsible sections (**General**, **Account & Sync**, and **Advanced**) alongside **Appearance**, **Game Directories**, and **Privacy & Network**, breaking long scrolling pages into focused, directly linkable subpages. [Help: settings-and-configuration]
- **Smart Settings Search**: Searching in Settings now filters across nested sections and automatically expands matching groups without overwriting your saved sidebar layout.

### Fixes

- **Unified Cloud Destination Disconnect Button**: Both Microsoft OneDrive and Google Drive (as well as Dropbox) now consistently display a **Disconnect** button whenever connected, cleanly detaching the cloud storage destination without unlinking your Mundus Account sign-in provider. [Help: backups-and-cloud#cloud-destinations]
