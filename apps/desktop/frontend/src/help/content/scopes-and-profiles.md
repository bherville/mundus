---
id: scopes-and-profiles
title: "Scopes & Role Profiles"
category: scopes-profiles
summary: "Per-character and per-account scopes, Copy-From, and role loadouts."
tags: [scopes, profiles, characters, accounts, roles, copy-from, linking]
relatedViews: [profiles, installed]
cliCommand: mundus-cli profiles list
order: 30
---

# Scopes & Role Profiles

Elder Scrolls Online stores addon configurations in `AddOnSettings.txt`. Mundus provides granular control over how addons are enabled across your accounts, characters, and role-based profiles.

## Scopes

When viewing **My Addons**, the **Scope Selector** bar at the top lets you pick your target context:

- **Global Default (`#Default`)**: Applies to any account or character that does not have an explicit override section.
- **Account Scope (`@AccountName`)**: Configures addons for all characters logged into a specific ESO account.
- **Character Scope (`CharacterName (Server)`)**: Overrides addon states for a specific character (e.g., raiding vs. crafting loadouts).

> [!WARNING]
> Ensure The Elder Scrolls Online is closed before switching scopes or applying profiles. If ESO is running when settings are saved, the game client will overwrite your changes upon logout.

## Copy From Workflow {#copy-from}

Instead of manually toggling dozens of addons when creating an alternate character or setting up a new account, use **Copy From**:

1. Click the **Scope Selector** dropdown in **My Addons**.
2. Click **Copy From...** (or click the copy icon).
3. In the **Copy Scope Modal**, select your **Source Scope** (an existing character, account, or saved profile).
4. Select your **Target Scope** (where the settings should be copied to).
5. Choose whether to sync the settings to child character sections.
6. Click **Copy Addon Settings**.

## Account Management

Mundus discovers accounts and characters by reading `ZO_Ingame.lua` and `AddOnSettings.txt`:

1. Click the user/group icon in the **Scope Selector** to open the **Account & Character Manager**.
2. **Hide Inactive Characters**: Click the eye icon next to deleted or retired characters to keep your dropdown uncluttered.
3. **Manual Entry**: If a character does not appear automatically (e.g., fresh install), click **Add Account / Character** to register their name and server.

## Role-Based Profiles {#role-profiles}

Open the **Profiles** view (`mundus://view/profiles`) to save and restore complete addon loadouts (e.g. `Healer`, `Tank`, `PvP Cyrodiil`, `Trading & Crafting`):

- **Save Current Loadout**: Enter a profile name, choose the source scope, and click **Save Profile**.
- **Apply Loadout**: Click **Apply Loadout** on any saved profile card. You can choose to apply it globally, to an entire account, or to an individual character.

CLI equivalent:
```bash
# List saved profiles
mundus-cli profiles list

# Save current loadout
mundus-cli profiles save "PvP-Trial" --scope default

# Apply profile to a specific character
mundus-cli profiles apply "PvP-Trial" --target "char:PlayerOne"
```

## Character Linking

Mundus allows you to link characters directly to a role profile:

1. In **Profiles**, click **Manage Linked Characters** on a profile card.
2. Select which characters should automatically inherit this loadout.
3. When you update the profile, all linked characters remain in sync.

CLI equivalent:
```bash
mundus-cli profiles link --profile "Healer" --character "char:MyTemplar"
```
