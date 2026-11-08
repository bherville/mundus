---
id: scopes-and-profiles
title: "Scopes & Addon Profiles"
category: scopes-profiles
summary: "Per-character and per-account scopes, Copy Settings, role loadouts, and profile duplication."
tags: [scopes, profiles, characters, accounts, roles, copy-from, linking, duplicate]
relatedViews: [profiles, installed]
cliCommand: mundus-cli profiles list
order: 30
---

# Scopes & Addon Profiles

Elder Scrolls Online stores addon configurations in `AddOnSettings.txt`. Mundus provides granular control over how addons are enabled across your accounts, characters, and saved role-based addon profiles.

## Understanding Scopes vs. Profiles {#scopes}

- **ESO Game Scopes**: The live target sections written to `AddOnSettings.txt` that ESO executes in-game:
  - **Global Default (`#Default`)**: Baseline configuration for any account or character without explicit overrides.
  - **Account Scope (`@AccountName`)**: Configures addons for all characters logged into a specific ESO account.
  - **Character Scope (`CharacterName (Server)`)**: Overrides addon states for a specific character (e.g., raiding vs. crafting loadouts).
- **Addon Profiles**: Saved, named snapshots of addon enabled/disabled states managed by Mundus. Profiles can be duplicated, renamed, linked to multiple characters, or applied to any in-game scope on demand.

> [!WARNING]
> Ensure The Elder Scrolls Online is closed before switching scopes or applying profiles. If ESO is running when settings are saved, the game client will overwrite your changes upon logout.

## Copy Settings Workflow {#copy-from}

Instead of manually toggling dozens of addons when creating an alternate character or setting up a new account, use **Copy Settings**:

1. Click the **Scope or Profile** selector dropdown in **My Addons**.
2. Click **Copy Settings...** (or click the copy icon).
3. In the modal, select your **Source** (an existing character, account, or saved profile).
4. Select your **Destination Game Scope** (where the settings should be copied).
5. Choose whether to sync the settings to child character sections.
6. Click **Copy Addon Settings**.

## Account Management

Mundus discovers accounts and characters by reading `ZO_Ingame.lua` and `AddOnSettings.txt`:

1. Click the user/group icon in the **Scope Selector** to open the **Account & Character Manager**.
2. **Hide Inactive Characters**: Click the eye icon next to deleted or retired characters to keep your dropdown uncluttered.
3. **Manual Entry**: If a character does not appear automatically (e.g., fresh install), click **Add Account / Character** to register their name and server.

## Managing Addon Profiles {#role-profiles}

Open the **Addon Profiles** view (`mundus://view/profiles`) to save and restore complete addon loadouts (e.g. `Healer`, `Tank`, `PvP Cyrodiil`, `Trading & Crafting`):

- **Capture Loadout**: Enter a profile name, choose the capture source (All settings, Global Default, a specific character/account, or an existing profile to duplicate), and click **Save Profile**.
- **Quick Save from My Addons**: In **My Addons**, open the selector dropdown and click **Save Current as Profile...** to instantly save your current setup without leaving the view.
- **Duplicate Profile**: Click the **Duplicate** button on any profile card to create an independent copy with a new name.
- **Rename Profile**: Click the edit/pencil icon next to a profile title to update its display name.
- **Search Profiles**: Filter profiles and linked characters using the search box above the profile grid.
- **Apply Loadout**: Click **Apply Loadout** on any saved profile card. You can apply it globally, to an entire account, or to an individual character.

CLI equivalents:
```bash
# List saved profiles
mundus-cli profiles list

# Save current loadout from character
mundus-cli profiles save "PvP-Trial" --scope "char:NA Megaserver-PlayerOne"

# Duplicate an existing profile
mundus-cli profiles duplicate "PvP-Trial" "PvP-Arcanist"

# Rename a profile
mundus-cli profiles rename "PvP-Trial" "PvP-Stamina"

# Apply profile to a specific character
mundus-cli profiles apply "PvP-Stamina" --target "char:NA Megaserver-PlayerOne"
```

## Character Linking {#character-linking}

Mundus allows you to link characters directly to an Addon Profile:

1. In **Addon Profiles**, click **Manage Linked Characters** on a profile card.
2. Select which characters should automatically inherit this loadout. Use the **Select All** / **Deselect All** button per account for quick multi-character assignment.
3. When you update the profile, all linked characters remain in sync.

CLI equivalent:
```bash
mundus-cli profiles link --profile "Healer" --character "char:NA Megaserver-MyTemplar"
```
