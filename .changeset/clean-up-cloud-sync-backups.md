---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"cli": minor
---

### Improvements

- **Unified Backup Creation Workflow**: Consolidated all manual backup triggers across Cloud Sync & Version History and the Dashboard Data Protection card into a single **Create Backup** confirmation modal, removing the redundant **Create Local Checkpoint** button. [Help: backups-and-cloud#creating-backups]
- **Multi-Remote Destination Selection**: The **Create Backup** modal always prompts to confirm and lets you select which configured cloud destinations should also receive the backup alongside Local Storage, with clear notices when Cloud Sync is paused in Privacy Settings or the encryption vault is locked.
- **Consistent Backup Terminology & Location Badges**: Standardized terminology from mixed "Checkpoint" and "Snapshot" labels to **Backup** across the Desktop UI, CLI, and Help Center, and updated the Version History **Location** column to clearly indicate **Local**, **Cloud**, or **Local & Cloud**.
