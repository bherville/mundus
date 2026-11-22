---
id: mundus-account
title: "Mundus Account & Linked Providers"
category: settings-config
summary: "Sign in with Google or GitLab, link an existing social @handle, and manage connected sign-in providers."
tags: [account, login, google, gitlab, handle, identity, cli, privacy]
relatedViews: [settings]
cliCommand: mundus-cli account status
order: 75
---

# Mundus Account & Linked Providers

A **Mundus Account** connects your desktop app, CLI, and Mundus web tools under a single passwordless identity powered by **Google** or **GitLab**.

> [!NOTE]
> A **Mundus Account** is for cloud identity and cross-device features. It is separate from your local **ESO Game Accounts** (scopes), which organize `AddOns` and `SavedVariables` on disk.

## Overview {#overview}

1. Open **Settings -> Mundus Account** (`mundus://view/settings/account`).
2. Choose **Sign in with Google** or **Sign in with GitLab**.
3. Complete the sign-in prompt in your browser and return to Mundus.

Mundus never stores passwords. Authentication sessions are secured with industry-standard OAuth2 tokens and governed by the `mundus_account` toggle in **Settings -> Privacy & Network**.

CLI equivalent:
```bash
# Sign in via browser (or use --device in headless terminals)
mundus-cli account login --provider google
mundus-cli account login --device

# Check sign-in status and linked providers
mundus-cli account status
```

## Linked Sign-In Providers {#linked-providers}

You can link both **Google** and **GitLab** to the same Mundus Account so you can sign in with either provider:

- **Google**: Verifies your email/profile and requests app-scoped Google Drive access (`drive.file`) so you can store cloud backups in your Drive. Mundus can only access the `MundusBackups` folder it creates and never reads your personal Drive files.
- **GitLab**: Requests strictly read-only **`read_user`** verification (Mundus never requests repository write scopes).
- **Safety Guard**: Mundus prevents unlinking your last remaining sign-in provider until another provider is linked.

```bash
# Link a second provider
mundus-cli account link gitlab

# Unlink a secondary provider
mundus-cli account unlink gitlab
```

## Google Drive Cloud Backup Integration {#google-drive-integration}

Linking a **Google** account to your Mundus Account automatically enables [Google Drive Cloud Backups](backups-and-cloud#google-drive):

1. If you signed in with **Google**, Google Drive backups are enabled automatically.
2. If you signed in with **GitLab** (or have an existing local Google Drive backup token), open **Settings -> Mundus Account** or **Settings -> Backups & Cloud** and click **Link Google Account**.
3. Once linked, Mundus refreshes your Google Drive access tokens automatically in the background without requiring repeated sign-ins.

## Linking an Existing Social @Handle {#legacy-handle-migration}

If you previously claimed a standalone `@handle` for [Social Sharing](social-sharing):

1. Sign in to your Mundus Account in **Settings -> Mundus Account**.
2. Click **Link @handle** in the **Link Existing Social Handle** banner.
3. Your existing `@handle`, friends list, blocked users, and Social Inbox history are preserved and attached to your Mundus Account.

```bash
mundus-cli account link-handle
```

## Privacy Controls {#privacy-controls}

You can disable **Enable Mundus Account Sign-In** at any time in **Settings -> Privacy & Network**. When disabled, Mundus blocks all outbound account authentication requests and clears active account actions from the UI.
