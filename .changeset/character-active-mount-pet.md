---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Active Mount & Non-Combat Pet on Character Profile**: Character scans now capture each character's currently active Mount and Non-Combat Pet (without scanning full mount or pet collections) and display them with their in-game reference icons right beneath the Race, Class, and Alliance summary in the Character Profile header. [Help: characters#active-mount-non-combat-pet]
- **Per-Character Visibility Toggle**: Added an inline Hide/Show toggle so you can choose per character whether to display or collapse the Active Mount & Non-Combat Pet strip.
- **CLI Mount & Pet Inspection**: `mundus-cli characters show` now reports each character's active Mount and Non-Combat Pet, and `mundus-cli characters list --show-mount-pet` adds them as optional table columns alongside JSON and YAML output.
