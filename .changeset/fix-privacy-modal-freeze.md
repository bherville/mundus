---
"mundus": patch
"desktop-frontend": patch
"desktop-backend": patch
"core": patch
---

### Fixes

- **Upgrade Privacy Review Freeze**: Fixed an issue where upgrading to a new version of Mundus could open the **What's New** dialog over or alongside the **New Connected Features & Privacy Review** prompt, locking interactions and preventing players from saving preferences or dismissing the screen. [Help: privacy-and-security#upgrade-consent]
- **Privacy Preferences Saving & Recovery**: Fixed settings persistence so save errors are surfaced clearly instead of failing silently, added support for saving all nested privacy dropdowns from the upgrade review modal, improved scrolling on compact displays, and added a **Continue for This Session** fallback if local settings fail to save. [Help: privacy-and-security#upgrade-consent]
