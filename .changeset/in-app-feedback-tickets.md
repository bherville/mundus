---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
"mundus-worker": minor
---

### Features

- **In-App Feedback & Bug Reporting**: Added a dedicated **Feedback** screen in the sidebar (with quick links from **About** and **Help**) so players can submit bug reports, troubleshooting issues, feature suggestions, and UI feedback directly from Mundus or via a pre-filled browser ticket. [Help: troubleshooting-and-performance#submitting-feedback]
- **Automatic Version, Date & Time Tagging**: Feedback tickets automatically capture your current Mundus version, submission date and time (local and UTC), and platform details so you never have to look them up or be asked for your version later. [Help: troubleshooting-and-performance#submitting-feedback]
- **Transparent Data Disclosure & Privacy Controls**: Added an explicit **What Information Is Captured & Submitted** panel with per-ticket toggles and **Settings -> Privacy** defaults, allowing you to exclude local platform info, version/timestamp metadata, or optional redacted diagnostics while still submitting feedback. [Help: troubleshooting-and-performance#submitting-feedback]
- **CLI Feedback Commands**: Added `mundus-cli feedback categories`, `mundus-cli feedback preview`, and `mundus-cli feedback submit` (with `--no-system-info`, `--no-version-info`, and `--include-diagnostics` flags) for full terminal parity. [Help: cli-reference]

### Documentation & Help

- **Feedback User Guide**: Added a step-by-step **Submitting Feedback & Bug Tickets** guide in **Help & User Guides** explaining feedback categories, automatic version tagging, privacy opt-out controls, and CLI usage. [Help: troubleshooting-and-performance#submitting-feedback]
