---
id: backups-and-cloud
title: "Cloud Sync & Version History"
category: backups-cloud
summary: "Multi-machine Cloud Sync, rolling version history snapshots, Google Drive, S3 storage, and Zero-Knowledge encryption."
tags: [sync, backups, cloud, gdrive, s3, encryption, savedvariables, snapshots, restore]
relatedViews: [backups, settings]
cliCommand: mundus-cli sync now
order: 40
---

# Cloud Sync & Version History

ESO stores in-game addon configurations and UI layouts in `SavedVariables`, while Mundus tracks your installed addon manifest, role loadout profiles, preferences, and optional identity. **Cloud Sync & Version History** unifies automatic cross-PC synchronization and rolling recovery snapshots in one place.

## Overview

A Mundus sync snapshot is a portable compressed archive (`SavedVariables` `.lua` files plus a structured `mundus_sync.json` manifest) stored on your local disk (`~/.mundus/backups/<Context>`) and optionally replicated to your own **Google Drive** or **Amazon S3 / S3-compatible** bucket.

Cloud Sync protects you against:
- Switching between a desktop PC, laptop, or Steam Deck without redoing UI settings.
- In-game addon crashes or accidental profile overwrites (via rolling version history checkpoints).
- Clean OS reinstalls (missing addons in the synced manifest are queued automatically on restore).

## Cloud Sync & Multi-Machine Workflows {#cloud-sync}

When a cloud destination (**Google Drive** or **S3**) is configured in **Settings -> Account & Sync** (`mundus://view/settings/account`):

1. **Startup Auto-Sync**: When Mundus launches or switches active Contexts, it compares your local revision hash with your remote cloud manifest. If another machine pushed a newer revision and your local files are unchanged, Mundus pulls the update automatically.
2. **Debounced Auto-Push**: Installing, updating, removing addons, or saving loadout profiles automatically queues a debounced Cloud Sync push in the background.
3. **Rolling Version History**: Mundus keeps up to your configured retention count (default: `15` snapshots) both locally and in the cloud so you can always roll back to an earlier revision in the **Cloud Sync & Version History** view (`mundus://view/backups`).

```bash
# Check local vs. remote sync state
mundus-cli sync status

# Run smart bidirectional sync (or pass --pull / --push)
mundus-cli sync now
mundus-cli sync now --pull
mundus-cli sync now --push
```

## Creating and Restoring Snapshots {#creating-and-restoring}

In **Cloud Sync & Version History** (`mundus://view/backups`):

- **Sync Now**: Manually triggers an immediate Cloud Sync check and transfer.
- **Create Checkpoint**: Creates a manual timestamped local & cloud snapshot (`Sync` / `Local Checkpoint`).
- **Restore Snapshot**: Click the restore icon on any revision row. After confirmation, Mundus validates the archive, decrypts it if encrypted, restores all included categories, and automatically queues installation of any missing addons from the synced manifest.
- **Location Badges**: Each snapshot displays whether it is **Synced** (both local and cloud), **Cloud** (remote-only), or **Local**.

```bash
# Create an immediate snapshot
mundus-cli backups create

# List all version history snapshots (local + cloud)
mundus-cli sync history

# Restore or delete a specific snapshot
mundus-cli sync restore SavedVariables-Live-2026-11-22_120000.zip
mundus-cli sync delete SavedVariables-Live-2026-11-22_120000.zip
```

## What to Sync {#what-to-sync}

Under **Settings -> Account & Sync -> What to Save in Cloud Sync**, five granular toggles let you choose exactly what is included in your cloud backup:

### SavedVariables (`.lua` Addon Settings & Game Data) {#sync-saved-variables}
Saves the `.lua` settings files in your ESO `SavedVariables` folder — UI layouts, minimap coordinates, combat tracker thresholds, crafting presets, and addon data tables *(default: on)*.

### Installed Addons Manifest {#sync-addons-manifest}
Records a lightweight list of your installed addon IDs so when you sign in on a new PC or after an OS reinstall, Mundus automatically queues and installs missing addons without uploading large addon folders *(default: on)*.

### Loadout Profiles & Character Assignments {#sync-profiles}
Syncs your custom role loadout profiles, sub-profiles, and character-to-profile assignments so your healer/DPS/tank presets follow you across PCs *(default: on)*.

### App Preferences, Vendor Watchlist & Followed Authors {#sync-preferences}
Syncs your Mundus UI preferences (theme, language, dashboard widget layout), pinned Golden/Luxury Vendor watchlist alerts, and linked addon authors *(default: on)*.

### Mundus Social Identity (`@handle` & Login Key) {#sync-social-identity}
Optionally bundles your non-custodial `@handle` login token inside cloud backups so setting up a second computer signs into your social identity automatically *(default: off)*.

> [!IMPORTANT]
> Because this token grants access to your `@handle` social account, we **strongly recommend enabling Password Protection** below before turning this toggle on.

```bash
# Inspect or update sync data toggles via CLI
mundus-cli sync toggles
mundus-cli sync toggles --include-identity=true --include-addon-list=true
```

## Password-Protecting Your Cloud Backups (Zero-Knowledge Encryption) {#zero-knowledge-encryption}

When you enable **Password-Protect Cloud Sync Backups**, Mundus locks every backup archive with **AES-256-GCM encryption** on your computer *before* uploading it to Google Drive or Amazon S3:

- **Total Privacy (Zero-Knowledge)**: Neither Google, Amazon, nor Mundus servers ever receive your backup password or can read your files.
- **Two Ways to Unlock on Another PC**: Once enabled, you can unlock backups on a new computer using **either** the **Backup Password** you chose **or** your exported **Mundus Recovery Key** (`mundus-key-v1:...`).
- **Save or Download Your Key**: Keep your Recovery Key safe using **Copy** or **Download** (`mundus-recovery-key.txt` saved with strict file permissions).
- **Automatic Local Unlock**: Once you unlock a PC, it stores an unlock key locally in `config.json` (`0600`) so automatic background sync runs without asking for your password every time.

```bash
# Enable password protection
mundus-cli sync encrypt enable --passphrase "your-strong-passphrase"

# Unlock protected cloud backups on a second PC
mundus-cli sync encrypt unlock --passphrase "your-strong-passphrase"
mundus-cli sync encrypt unlock --recovery-key "mundus-key-v1:..."

# Turn off password protection for future snapshots
mundus-cli sync encrypt disable
```

## Conflict Resolution {#conflict-resolution}

If you modify addons or `SavedVariables` on two offline machines before syncing, Mundus detects a **Conflict** instead of silently overwriting either setup:

- An amber status dot highlights **Cloud Sync** in the sidebar, and a **Conflict Resolution** banner appears at the top of `Cloud Sync & Version History`.
- **Pull Cloud Version**: Downloads the remote revision to this PC. Mundus automatically saves a local `pre_sync_` safety checkpoint first so nothing is lost.
- **Push Local Version**: Uploads this PC's state as the new canonical cloud revision.

## Customizable Layout & Guided Tour {#customizable-layout}

You can tailor the **Cloud Sync & Version History** layout to suit your workflow:

- **Customize Widgets**: Click **Customize** in the top toolbar to hide, show, or rearrange dashboard widgets.
- **Guided Spotlight Tour**: Click **Tour** for an interactive walkthrough of live sync state, data toggles, and snapshot actions.

## Google Drive Synchronization {#google-drive}

Connect Google Drive directly inside **Settings -> Account & Sync** either automatically via **Sign in with Google (Mundus Account)** or via standalone **Connect Google Drive**:

- **App-Scoped Access**: Uses `drive.file` scope; Mundus can only read and write files inside its own `MundusBackups` folder.
- **Disconnect**: Click **Disconnect** at any time to revoke and remove standalone Google Drive credentials cleanly (`mundus-cli sync disconnect-gdrive`).

## S3-Compatible Cloud Storage

Users preferring AWS S3, Cloudflare R2, Backblaze B2, or MinIO can enter their endpoint, bucket, region, and keys under **Settings -> Account & Sync -> Cloud Sync Provider & Version History**.
