---
id: backups-and-cloud
title: "Backups & Cloud Sync"
category: backups-cloud
summary: "SavedVariables snapshots, Google Drive, and S3-compatible cloud storage."
tags: [backups, cloud, gdrive, s3, savedvariables, snapshots, restore]
relatedViews: [backups, settings]
cliCommand: mundus-cli backups create
order: 40
---

# Backups & Cloud Sync

ESO stores all in-game addon configurations, UI layouts, and add-on data in the `SavedVariables` directory. Mundus provides automated, compressed backups with optional cloud synchronization to ensure you never lose your UI setup.

## Overview

A Mundus backup is a compressed archive containing all `.lua` files from your `SavedVariables` directory.

Backups protect you against:
- In-game addon crashes that corrupt settings files.
- Accidental profile overwrites.
- System upgrades and hard drive failures.

## Creating and Restoring Backups {#creating-and-restoring}

In the **Data Management** view (`mundus://view/backups`):

- **Create Backup**: Click **Create Backup** to generate an immediate timestamped snapshot.
- **Restore Backup**: Click the restore icon next to any backup in the list. Mundus prompts for confirmation and unpacks the archive into your active `SavedVariables` folder.
- **Open Folder**: Click **Open Folder** to browse backup archives on disk.

> [!CAUTION]
> Always ensure Elder Scrolls Online is completely closed before restoring a backup! ESO overwrites `SavedVariables` files to disk on logout and will overwrite your restored files if running.

CLI equivalent:
```bash
# Create a backup
mundus-cli backups create

# List available backups
mundus-cli backups list

# Restore a specific backup
mundus-cli backups restore 2026-11-07-backup.zip
```

## Customizable Layout & Guided Tour {#customizable-layout}

The Backups view is powered by Mundus's modular widget framework:

- **Modular Cards**:
  - **Cloud Sync Provider**: Connect and manage cloud storage accounts (Google Drive or S3-compatible).
  - **Snapshot Policy & Automation**: Configure scheduled snapshots, retention caps, and automatic pre-update backups.
  - **Snapshots Archive**: Browse, search, filter, restore, or delete saved snapshots.
- **Card Sizing & Reordering**: Each card features sizing pills (`1x`, `2x`, `Full`) and reordering controls (drag handle and &uarr;/&darr; move buttons).
- **Customize Drawer**: Click **Customize** in the view header to show, hide, or reset cards to their default layout.
- **Spotlight Tour**: Click **Tour** in the view header to run an interactive spotlight tour highlighting snapshot creation, cloud syncing, and retention policies.

## Google Drive Synchronization {#google-drive}

You can automatically sync your backups to Google Drive using your [Mundus Account](mundus-account#google-drive-integration):

1. Open **Settings -> Backups & Cloud** (`mundus://view/settings/backups`).
2. Set **Provider** to **Google Drive**.
3. Sign in to your Mundus Account with Google — or if you signed in with GitLab, click **Link Google Account** to grant `drive.file` backup permission.
4. When enabled, every new backup created is automatically uploaded to a dedicated `MundusBackups` folder in your Google Drive.

## S3-Compatible Cloud Storage

Mundus supports any S3-compliant storage provider, including AWS S3, Cloudflare R2, Backblaze B2, and self-hosted MinIO:

1. Open **Settings -> Backups & Cloud**.
2. Select **S3 Compatible** as your cloud provider.
3. Configure the connection parameters:
   - **Endpoint**: e.g., `https://s3.us-east-1.amazonaws.com` (or your R2/B2 endpoint URL).
   - **Region**: e.g., `us-east-1` or `auto`.
   - **Bucket Name**: Name of your private backup bucket.
   - **Access Key & Secret Key**: Your S3 API credentials.
4. Optional **Cloud Folder / Prefix**: Defaults to `MundusBackups/`.
