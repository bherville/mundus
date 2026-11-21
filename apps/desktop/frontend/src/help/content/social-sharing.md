---
id: social-sharing
title: "Social Sharing & Safety"
category: social-sharing
summary: "Direct addon sharing, friend lists, Social Inbox, and user blocking."
tags: [social, share, inbox, friends, handle, recovery, blocking]
relatedViews: [installed, browse, settings]
cliCommand: mundus-cli social inbox
order: 50
---

# Social Sharing & Safety

Mundus includes an optional, privacy-conscious social networking framework that lets you share addons, receive recommendations from friends, and install curated packs directly within the app.

## Share Links

You can share individual addons or your entire active addon list:

- **Compact Short Links**: Generates a shareable URL like `https://apps.bherville.com/mundus/s/abc123` with rich Discord / OpenGraph previews.
- **Direct Protocol Links**: Generates a direct `mundus://addon/<id>` or `mundus://list/<ids>` URL that opens Mundus on another player's machine.
- **Copying Links**: Click the share icon on any addon card in **My Addons** or **Browse** to copy the link.

## Claiming a Handle {#claiming-handle}

To send and receive addons directly inside Mundus, claim a public `@handle`:

1. Click the **Inbox** icon in the top header or visit **Settings -> Privacy** (`mundus://view/settings/privacy`).
2. Enter your desired `@handle` (e.g. `@tamriel_healer`) and Public Display Name.
3. Optional **Discovery Email**: Provide an email address if you want friends to discover you via email lookup.

You can also sign in with a **Mundus Account** (Google or GitLab) and link an existing `@handle` in **Settings -> Mundus Account**. See [Mundus Account & Linked Providers](mundus-account#legacy-handle-migration).

## Account Recovery & Portable Keys

Mundus accounts are non-custodial and secure:

- **Email Verification & OTP**: If you provide an email, you will receive a verification link and can request one-time passcodes (OTP) to restore your profile on a new machine.
- **Portable Master Recovery Key**: In **Settings -> Privacy**, you can export a secure master key. Storing this key in a password manager allows you to restore your handle on any machine without needing email.

> [!IMPORTANT]
> Keep your recovery key private! Anyone with your recovery key can claim control of your `@handle`.

## Social Inbox & Friends {#inbox-and-friends}

The slide-over **Social Inbox Drawer** lets you manage interactions without interrupting your game preparations:

- **Inbox Tab**: Displays addon recommendations sent to you by friends. You can view rich details, install single addons, or launch the **Import Wizard** to install multi-addon packs in one click.
- **Friends Tab**: Search for users by `@handle` or display name and send friend requests.
- **Status Badges**: Real-time counter badges alert you to incoming friend requests and new addon shares.

CLI equivalent:
```bash
# View incoming notifications
mundus-cli social inbox

# List friends
mundus-cli social friends

# Send an addon to a friend
mundus-cli social share 1234 --to "@friend_handle"
```

## User Blocking & Safety Controls

Mundus provides strict safety controls to prevent harassment or unwanted shares:

- **Discoverability Modes**: In **Settings -> Privacy**, configure who can find you:
  - `Public`: Discoverable by handle search.
  - `Friends Only`: Only existing friends can send you addons.
  - `Private`: Completely hidden from directory search.
- **Instant Blocking**: Click **Block User** on any incoming request or inbox notification to permanently block that user. Blocked users cannot message you, share addons, or view your online status.
- **Blocked Users List**: View and manage unblocking in **Settings -> Privacy**.
