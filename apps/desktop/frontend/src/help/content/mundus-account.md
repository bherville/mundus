---
id: mundus-account
title: "Mundus Account & Cloud Sync Settings"
category: settings-config
summary: "Unified sign-in (Google, GitLab, Microsoft, portable @handle), data storage separation, multi-device sessions, and key rotation."
tags: [account, login, google, gitlab, microsoft, onedrive, handle, identity, sync, cli, privacy, security]
relatedViews: [settings, backups]
cliCommand: mundus-cli account status
order: 75
---

# Mundus Account & Cloud Sync Settings

Your **Account & Sync** section (**Settings -> Account & Sync**) organizes your **Account & Providers** (`mundus://view/settings/account/profile`), **Cloud Destinations** (`mundus://view/settings/account/destinations`), **Synced Categories & Retention** (`mundus://view/settings/account/categories`), and **Zero-Knowledge Encryption** (`mundus://view/settings/account/encryption`) into dedicated subpages.

> [!NOTE]
> A **Mundus Account** governs cloud sign-in, social sharing, and Cloud Sync connections. It is separate from your local **ESO Game Accounts** (scopes), which organize `AddOns` and `SavedVariables` on disk.

## Overview {#overview}

1. Open **Settings -> Account & Sync -> Account & Providers** (`mundus://view/settings/account/profile`).
2. Choose **Sign in with Google**, **Sign in with GitLab**, **Sign in with Microsoft**, or restore/claim a non-custodial **`@handle`**.
3. Complete the browser prompt and return to Mundus.

Mundus never stores passwords. Authentication uses OAuth2 PKCE tokens (or non-custodial recovery keys) governed by `mundus_account` and `cloud_backups` toggles in **Settings -> Privacy & Network**.

CLI equivalent:
```bash
# Sign in via browser (google, gitlab, or microsoft — or use --device in headless terminals)
mundus-cli account login --provider microsoft
mundus-cli account login --device

# Check sign-in status and linked providers
mundus-cli account status
```

## What Lives in Google Drive vs. Mundus Servers {#what-lives-where}

Mundus keeps personal archive data out of central application databases:

- **Your Local Disk (`~/.mundus/backups`) & Google Drive / S3**: Stores your `SavedVariables`, addon manifests, loadout profiles, UI preferences, and optional encrypted identity checkpoints.
- **Mundus Cloudflare Worker & D1**: Stores only your social directory (`@handle`, friends, blocked users), ephemeral 30-day addon share inbox deliveries, and Better Auth / multi-device session tokens.

When **Zero-Knowledge Encryption** is enabled in [Cloud Sync & Version History](backups-and-cloud#zero-knowledge-encryption), snapshots are encrypted locally with AES-256-GCM before upload so only keys on your PC can read them.

## Linked Sign-In Providers {#linked-providers}

You can link **Google**, **GitLab**, and **Microsoft** to the same Mundus Account so you can sign in with any provider:

- **Google**: Verifies your email/profile and requests app-scoped Google Drive access (`drive.file`) so you can store Cloud Sync archives in your Drive. Mundus can only access the `MundusBackups` folder it creates and never reads personal Drive files.
- **Microsoft**: Verifies your Microsoft profile and requests OneDrive access (`Files.ReadWrite` + `offline_access`) so your OneDrive destinations stay authenticated across devices.
- **GitLab**: Requests strictly read-only **`read_user`** verification (Mundus never requests repository write scopes).
- **Safety Guard**: Mundus prevents unlinking your last remaining sign-in provider until another provider is linked.

```bash
# Link a second provider
mundus-cli account link microsoft

# Unlink a secondary provider
mundus-cli account unlink gitlab
```

## Google Drive Cloud Sync Integration {#google-drive-integration}

Linking a **Google** account to your Mundus Account automatically enables [Google Drive Synchronization](backups-and-cloud#google-drive):

1. If you signed in with **Google**, Google Drive Cloud Sync destinations using your Mundus Account are authorized automatically.
2. If you signed in with **GitLab**, open **Settings -> Account & Sync -> Account & Providers** and click **Link Google**, then add a Google Drive destination in **Settings -> Account & Sync -> Cloud Destinations**.
3. Mundus refreshes your Google Drive access tokens automatically in the background across machines.

## Linking & Managing a Social @Handle {#legacy-handle-migration}

If you claimed a standalone `@handle` for [Social Sharing](social-sharing):

1. Sign in to your Mundus Account in **Settings -> Account & Sync**.
2. Click **Link @handle** in the **Link Existing Social Handle** banner to attach friends, blocked users, and inbox history to your Mundus Account.
3. Update your Display Name or verify your Discovery Email right inside **Settings -> Account & Sync -> Social Handle & Portable Recovery Key**.

```bash
mundus-cli account link-handle
```

## Multi-Device Sessions, Key Rotation & Sign-Out {#portable-recovery-key}

Signing into your `@handle` via Email OTP or Portable Recovery Key on a second PC creates an isolated **device session** without signing out your other computers:

- **Unlink This Device**: Click **Unlink Device** (or run `mundus-cli social logout`) to revoke only the current PC's session token. Your Portable Recovery Key and other PCs keep working.
- **Rotate Master Key**: If a recovery key was exposed, click **Rotate Key** (`mundus-cli social key rotate`) to generate a fresh `mundus-key-v1:...` secret and sign out all other sessions immediately.

## Synced Web Preferences {#synced-preferences}

Your **Display Timezone** (IANA timezone) and **Clock Format** (`12h` or `24h`) sync automatically across **Mundus Desktop**, the **Weekly Vendors** web tracker (`apps.bherville.com/mundus/vendors/`), and the Mundus CLI:

1. In **Settings -> Account & Sync**, choose your preferred timezone and clock format under **Synced Web Preferences**.
2. On the Weekly Vendors web page, sign in with Google or GitLab (or adjust the timezone selector locally if signed out) to view Golden Vendor, Luxury Furnisher, and Archive reset times in your local time.

```bash
# View your synced timezone and clock format
mundus-cli account prefs get

# Update your synced timezone and clock format
mundus-cli account prefs set --timezone America/Chicago --time-format 24h
```

## Privacy Controls {#privacy-controls}

You can disable **Enable Mundus Account Sign-In** or **Enable Remote Cloud Sync & Backups** at any time in **Settings -> Privacy & Network**. When disabled, Mundus enforces transport-layer blocking on outbound requests and pauses remote cloud transfers while keeping local checkpoints working.
