---
"mundus": patch
"core": patch
"cli": patch
"desktop-backend": patch
"desktop-frontend": patch
---

### Fixes

- **Mundus Advisor Detection**: Automatically recognizes **Mundus Advisor** in your ESO AddOns folder even when installed manually without Mundus metadata, so it is included in update checks.
- **Mundus Addon Update Checks**: Uses proper version ordering when comparing installed and available Mundus addon releases, preventing missed updates or false downgrade prompts.
- **Fresh Update Results**: Clicking **Check Updates** now bypasses cached registry responses so newly published Mundus addon releases appear right away.
