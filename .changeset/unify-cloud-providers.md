---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Unified Cloud Storage Onboarding & Privacy Setup**: First-run setup and upgrade privacy review now share the unified Cloud Destinations experience, letting you configure Google Drive, Microsoft OneDrive, Dropbox, S3 Compatible, and Azure Storage destinations with the same cards, status indicators, and connection testing as Settings. [Help: backups-and-cloud#cloud-destinations]

### Improvements

- **Consistent Cloud Provider Architecture**: Standardized all five remote cloud storage providers across the desktop app and CLI under a single driver interface and declarative provider registry so connection, authentication, and disconnection behave uniformly everywhere.
- **Documentation & CLI Reference Updates**: Updated Help Center guides and CLI documentation to remove retired single-provider commands in favor of `mundus-cli backup destinations`. [Help: cli-reference]
