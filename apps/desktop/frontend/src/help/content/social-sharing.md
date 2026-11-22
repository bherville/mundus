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

1. Click the **Inbox** icon in the sidebar or visit **Settings -> Account & Sync** (`mundus://view/settings/account`) or **Settings -> Privacy** (`mundus://view/settings/privacy`).
2. Enter your desired `@handle` (e.g. `@tamriel_healer`) and Public Display Name.
3. Optional **Discovery Email**: Provide an email address if you want friends to discover you via email lookup.

You can also sign in with a **Mundus Account** (Google or GitLab) and link an existing `@handle` in **Settings -> Account & Sync**. See [Mundus Account & Cloud Sync Settings](mundus-account#legacy-handle-migration).

## Account Recovery & Portable Keys

Mundus accounts are non-custodial and support multiple PCs safely:

- **Email Verification & OTP**: Request one-time passcodes (OTP) to add another PC as an active device session without logging out your existing computers.
- **Portable Master Recovery Key**: In **Settings -> Account & Sync**, you can export a master key (`mundus-key-v1:...`), rotate it to sign out old devices (`Rotate Key`), or sign out a single device (`Unlink Device`).

> [!IMPORTANT]
> Keep your recovery key private! Anyone with your recovery key can recover your `@handle` or unlock your Zero-Knowledge Cloud Vault if wrapped with it.

## Social Inbox & Friends {#inbox-and-friends}

The slide-over **Social Inbox Drawer** lets you manage interactions without interrupting your game preparations:

- **Inbox Tab**: Displays addon recommendations sent to you by friends. You can view rich details, install single addons, or launch the **Import Wizard** to install multi-addon packs in one click.
- **Friends Tab**: Search for users by `@handle` or display name and send friend requests.
- **Status Badges**: Real-time counter badges alert you to incoming friend requests and new addon shares.

CLI equivalents:
```bash
# View incoming notifications
mundus-cli social inbox

# List friends
mundus-cli social friends

# Send an addon to a friend
mundus-cli social send --to @healer_friend --addon 1391
```

## User Blocking & Safety Controls

Mundus provides zero-tolerance controls against unwanted contact:

- **Block Anywhere**: Click the Block action directly on any incoming notification card, pending friend request, or friend entry. Blocking immediately removes pending interactions and prevents that user from searching or sending you requests or shares.
- **Visibility Modes**: Configure **Discoverability** and **Sharing Privacy** separately in **Settings -> Privacy & Network** (`Public`, `Friends Only`, or `Private`).
- **Blocked Users List**: View and unblock users anytime in the **Social Inbox Drawer -> Blocked** tab or **Settings -> Privacy & Network**.
