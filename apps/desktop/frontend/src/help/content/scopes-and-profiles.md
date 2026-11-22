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

ESO does not delete character sections from `AddOnSettings.txt` or `ZO_Ingame.lua` when you delete a character in-game. Mundus discovers all recorded accounts and characters and lets you hide inactive scopes cleanly:

1. Open **Manage Characters & Scopes** from **Addon Profiles** (`mundus://view/profiles`) or click **Manage Accounts & Scopes...** in the **Scope Selector** dropdown.
2. **Hide Inactive or Deleted Characters**: Click the eye icon next to any deleted or retired character (including unassigned legacy entries from `AddOnSettings.txt`) to hide its scope. Hidden characters are excluded from dropdowns, **Select All** linking, and active profile character counts without modifying your game files.
3. **Filter & Restore**: Use the **All / Active / Hidden** filter buttons to inspect hidden characters and restore them at any time.
4. **Manual Entry**: If a character does not appear automatically (e.g., fresh install), click **Add Account** or **Add Character** to register their name and server.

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

## Character Linking & Tag Auto-Linking {#character-linking}

Mundus allows you to link characters manually or automatically by character tag to an Addon Profile:

1. In **Addon Profiles**, click **Manage Linked Characters** on a profile card.
2. **Manual Character Links**: Select which active characters should always follow this loadout. Manual links always take precedence over tag-based auto-linking.
3. **Auto-Link by Character Tags**: Add one or more character tags (`Match ALL` or `Match ANY`) so newly created or updated characters matching those tags resolve to this profile automatically. Preview matched characters inline before saving, and optionally apply the profile to newly auto-linked characters immediately.
4. **Hide Inactive Characters Inline**: Click the eye icon on any character row right inside the linking dialog (or in the **Scope Selector** dropdown) to immediately hide a deleted character and exclude it from your linked character count. Toggle **Show Hidden** to view and restore hidden characters.
5. When you update or sync the profile, all active linked characters receive your changes cleanly.

CLI equivalents:
```bash
# Link a character manually to a profile
mundus-cli profiles link --profile "Healer" --character "char:NA Megaserver-MyTemplar"

# Configure tag-based auto-linking on a profile
mundus-cli profiles link-tags "Trial Healer" --tags "role:healer,environment:pve" --match all

# List discovered account and character scopes (with Active/Hidden status)
mundus-cli profiles scopes
```

## Dynamic Addon Tag Rules {#addon-tag-rules}

Profiles can include ordered **Addon Tag Rules** that automatically enable or disable addons matching either user tags or read-only source metadata tags:

1. Click **Addon Tag Rules** on any profile card in **Addon Profiles** (or click **Addon Rules** inside the active profile banner in **My Addons**).
2. Add rules specifying whether to **Enable** or **Disable** matching addons using **Match ALL tags** or **Match ANY tag**.
3. Reorder rules top-to-bottom—rules are evaluated after explicit addon toggles and sub-profile overrides, and later rules override earlier ones.
4. Review the **Live Rule Preview** before saving, and optionally check **Sync updated rules to all linked characters now** to write changes immediately to `AddOnSettings.txt`.

CLI equivalent:
```bash
# Set ordered addon tag rules on a profile
mundus-cli profiles addon-rules "PvP Stamina" --rule "enable:any:environment:pvp" --rule "disable:all:heavy" --sync
```

## Sub-Profiles & Inheritance {#sub-profiles}

Sub-profiles allow you to create class-specific or scenario-specific variations of a base profile without duplicating your entire addon list:

- **Create Sub-Profile**: On any base profile card (e.g. `Healer`), click **Create Sub-Profile** and provide a name (e.g. `Arcanist`).
- **Inheritance & Overrides**: The sub-profile inherits all enabled and disabled addon states from the parent base profile. Any addon you toggle in the sub-profile acts as an override (for example, enabling a Crux tracking addon for Arcanists).
- **Cascading Updates**: When you update the base profile (such as enabling a new raid notification addon), all sub-profiles and their linked characters automatically receive the update without manual syncing.
- **Safe Deletion**: If a parent profile is deleted, its sub-profiles are automatically converted into standalone profiles with their effective merged loadouts preserved.

CLI equivalents:
```bash
# Create a sub-profile inheriting from a base profile
mundus-cli profiles create-sub "<parent-id>" "Arcanist Healer"

# Reset an addon override in a sub-profile, restoring inheritance from parent
mundus-cli profiles reset-override "<sub-profile-id>" "CruxTracker"
```

## Character Showcase Integration {#character-showcase}

Each character discovered in `AddOnSettings.txt` or `MundusAdvisor.lua` also appears in the **Characters** showcase view (`mundus://view/characters`). Characters hidden via **Manage Accounts & Characters** are automatically hidden from both Addon Profiles and the Character Showcase.
