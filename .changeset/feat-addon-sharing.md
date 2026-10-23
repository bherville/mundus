---
"core": minor
"desktop-backend": minor
"desktop-frontend": minor
"cli": minor
"tools": patch
---

feat(share): add addon sharing and list sharing via web links and mundus:// protocol

- Created core `share` package supporting single addon and addon list links with validation and compression
- Added web share URL generator using `https://apps.bherville.com/mundus/s/...`
- Added Share buttons to addon details modal, card action menu, and installed addons view
- Integrated deep link handler in desktop app to automatically preview shared addon lists via the import wizard
- Added CLI commands: `mundus-cli share [<id>|--all] [--raw]` and `mundus-cli import-link <url|uri>`
- Registered macOS `CFBundleURLTypes` in `Info.plist` and Wails `OnUrlOpen` hook
- Added Linux package post-install MIME/desktop database update scripts

