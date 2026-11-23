---
id: backups-and-cloud
title: "Cloud Sync & Version History"
category: backups-cloud
summary: "Multi-machine Cloud Sync, rolling version history snapshots, Google Drive, OneDrive, Dropbox, S3, Azure Storage, and Zero-Knowledge encryption."
tags: [sync, backups, cloud, gdrive, onedrive, dropbox, s3, azure, encryption, savedvariables, snapshots, restore]
relatedViews: [backups, settings]
cliCommand: mundus-cli sync now
order: 40
---

# Cloud Sync & Version History

ESO stores in-game addon configurations and UI layouts in `SavedVariables`, while Mundus tracks your installed addon manifest, role loadout profiles, preferences, and optional identity. **Cloud Sync & Version History** unifies automatic cross-PC synchronization and rolling recovery snapshots in one place.

## Overview

A Mundus sync snapshot is a portable compressed archive (`SavedVariables` `.lua` files plus a structured `mundus_sync.json` manifest) stored on your local disk (`~/.mundus/backups/<Context>`) and optionally replicated to one or more remote cloud destinations: **Google Drive**, **Microsoft OneDrive**, **Dropbox**, **Amazon S3 / S3-compatible**, or **Azure Storage Account**.

Cloud Sync protects you against:
- Switching between a desktop PC, laptop, or Steam Deck without redoing UI settings.
- In-game addon crashes or accidental profile overwrites (via rolling version history checkpoints).
- Clean OS reinstalls (missing addons in the synced manifest are queued automatically on restore).

## Multi-Destination Cloud Sync & Manual Backups {#cloud-destinations}

In **Settings -> Account & Sync -> Cloud Destinations** (`mundus://view/settings/account/destinations`), you can add **multiple remote storage destinations** at the same time (for example, syncing to Google Drive and OneDrive while keeping an Azure Storage Account or Dropbox destination for manual checkpoints):

- **Enabled**: Controls whether the destination is active for backup listing, manual backups, and uploads.
- **Auto-Sync**: Controls whether automatic startup/debounced multi-machine sync pushes and pulls to this destination.
- **Disconnect**: Detaches a connected OAuth destination (Google Drive, Microsoft OneDrive, or Dropbox) without unlinking your Mundus Account sign-in provider.
- **Test Connection**: Verifies credentials and connectivity directly against the remote storage API.

When multiple destinations are enabled for **Auto-Sync**:
1. **Fan-Out Push**: Mundus builds your backup archive once and pushes it to all sync-enabled destinations. If one destination is temporarily offline, healthy destinations still complete.
2. **Highest-Revision Pull & Mirror**: Mundus pulls from the destination with the newest revision and automatically mirrors that revision to any lagging sync-enabled destinations.

```bash
# Manage multiple cloud destinations from the CLI
mundus-cli backup destinations list
mundus-cli backup destinations add --provider onedrive --name "Work OneDrive"
mundus-cli backup destinations test <id>
```

## Cloud Sync & Multi-Machine Workflows {#cloud-sync}

When one or more cloud destinations are configured with **Auto-Sync** in **Settings -> Account & Sync** (`mundus://view/settings/account`):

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

## Creating and Restoring Backups {#creating-and-restoring}

In **Cloud Sync & Version History** (`mundus://view/backups`):

- **Sync Now**: Manually triggers an immediate Cloud Sync check and transfer across all sync-enabled destinations.
- **Create Backup**: Opens the **Create Backup** confirmation modal from either **Cloud Sync & Version History** or the Dashboard **Data Protection** widget.
- **Upload to Destination**: Push any existing backup to additional configured cloud destinations from the row action or right-click menu.
- **Restore Backup**: Click the restore icon on any revision row. After confirmation, Mundus validates the archive, decrypts it if encrypted, restores all included categories, and automatically queues installation of any missing addons from the synced manifest.
- **Delete Backup**: Delete a backup from Local Storage and all remotes, or select specific destinations to delete from.
- **Location & Provider Badges**: Each backup displays whether it is **Local & Cloud**, **Cloud**, or **Local**, along with badges for every remote provider holding a copy.

### Creating a Backup {#creating-backups}

Whenever you click **Create Backup**, Mundus prompts you to confirm before creating the archive:

1. **Backup Name (Optional)**: Enter a custom label or leave blank to generate a timestamped filename automatically.
2. **Storage Locations**: **Local Storage** is always included. If you have one or more cloud destinations configured, toggle their checkboxes to also upload the backup remotely (or click **Local Only** to keep it on your PC).
3. **Privacy & Vault Guards**: If **Cloud Sync & Backups** is disabled in Privacy Settings or your Zero-Knowledge Vault is locked, remote checkboxes are disabled so you can still create a local backup safely.

```bash
# Create an immediate backup targeting specific destinations (or --local-only)
mundus-cli backup create my-backup.zip --destinations local,<dest-id>
mundus-cli backup create --local-only

# Push an existing backup to additional cloud destinations
mundus-cli backup upload my-backup.zip --destinations <dest-id>

# List all version history backups (local + all destinations)
mundus-cli sync history

# Restore or delete a specific backup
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

When you enable **Password-Protect Cloud Sync Backups**, Mundus locks every backup archive with **AES-256-GCM encryption** on your computer *before* uploading it to any configured cloud destination:

- **Total Privacy (Zero-Knowledge)**: Neither cloud storage providers nor Mundus servers ever receive your backup password or can read your files.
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

Connect Google Drive inside **Settings -> Account & Sync -> Cloud Destinations** (`mundus://view/settings/account/destinations`) either automatically via **Sign in with Google (Mundus Account)** or via standalone **Connect Google Drive**:

- **App-Scoped Access**: Uses `drive.file` scope; Mundus can only read and write files inside its own `MundusBackups` folder.
- **Disconnect**: Click **Disconnect** on the destination card at any time to detach the destination cleanly (`mundus-cli backup destinations disconnect <id>`).

## Microsoft OneDrive Synchronization {#onedrive}

Add a **Microsoft OneDrive** destination in **Settings -> Account & Sync -> Cloud Destinations** (`mundus://view/settings/account/destinations`):

- **Sign in with Microsoft**: Linking Microsoft in your Mundus Account (`Files.ReadWrite` scope) automatically authorizes OneDrive destinations with background token refresh across devices.
- **Standalone PKCE Fallback**: You can also uncheck **Use linked Microsoft Mundus Account** and authenticate directly with a standalone Microsoft Entra ID Client ID via OAuth2 PKCE (`mundus-cli backup destinations auth <id>`).
- **Disconnect**: Click **Disconnect** on the destination card at any time to detach OneDrive without unlinking your Microsoft sign-in provider.

## Dropbox Synchronization {#dropbox}

Add a **Dropbox** destination in **Settings -> Account & Sync** and click **Connect Dropbox**:

- Uses standard **OAuth2 PKCE** (`token_access_type=offline`) with app-level file permissions (`files.content.write`, `files.content.read`, `files.metadata.read`).
- Optionally specify a custom Dropbox App Key if self-hosting or testing.

## Azure Storage Account (Blob Storage) {#azure-storage}

Add an **Azure Storage Account** destination in **Settings -> Account & Sync** using any of three authentication modes:

- **Connection String**: Standard Azure Storage connection string.
- **Account Name & Key**: Shared Key authentication against `https://<account>.blob.core.windows.net` (or a custom/Azurite endpoint).
- **SAS Token**: Scoped Shared Access Signature token for least-privilege container access.

## S3-Compatible Cloud Storage

Users preferring AWS S3, Cloudflare R2, Backblaze B2, or MinIO can enter their endpoint, bucket, region, and keys when adding an **S3 Compatible** destination under **Settings -> Account & Sync -> Cloud Sync Destinations & Version History**.
