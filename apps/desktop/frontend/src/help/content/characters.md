---
id: characters
title: "Character Showcase"
category: scopes-profiles
summary: "Inspect your ESO characters, combat stats, equipped gear paper-doll, active cosmetics, and local portraits."
tags: [characters, showcase, stats, equipment, gear, appearance, mount, non-combat-pet, pet, companions, portraits, screenshots, advisor, roles, environment, auto-switch, dps, healer, tank, pve, pvp]
relatedViews: [characters, dashboard, profiles]
cliCommand: mundus-cli characters list
order: 35
---

# Character Showcase

The **Characters** view (`mundus://view/characters`) gives you an out-of-game showcase of every character across your Elder Scrolls Online accounts, including their attributes, combat stats, equipped gear paper-doll, active cosmetics, and portraits.

## Overview {#overview}

Elder Scrolls Online does not write character stats, equipped gear, or appearance details to disk on its own. Mundus combines:

- **Local character discovery** from `AddOnSettings.txt` and `ZO_Ingame.lua` (giving basic names, accounts, and servers even before scanning).
- **Mundus Advisor snapshots** from `SavedVariables/MundusAdvisor.lua`, captured automatically in-game by the **Characters** module of Mundus Advisor.
- **Local portraits** stored inside your Mundus config directory (`character-portraits`).

Each character card shows a data completeness badge:
- **Full**: Captured by Mundus Advisor's Characters module (stats, attributes, gear, and cosmetics).
- **Basic**: Discovered from Mundus Advisor's Inventory module (`knownCharacters` and worn items).
- **Scope Only**: Discovered only from `AddOnSettings.txt`; log into the character in ESO to populate full details.

## Enabling the Advisor Characters Module {#advisor-module}

1. Install **Mundus Advisor** from the Browse view or click **Install Mundus Advisor** on the Characters page banner.
2. Log into Elder Scrolls Online and verify **Mundus Advisor** and its **Characters** module are enabled under `Settings -> AddOns -> Mundus Advisor`.
3. Log into each character you want to showcase. Snapshots update automatically on login, gear changes, level/CP gains, and logout.

## Stats, Gear Paper-Doll & Appearance {#stats-and-gear}

- **Overview & Stats**: Displays spent attribute points (Magicka, Health, Stamina), resources and recoveries, offensive power/critical/penetration, and defensive resistances.
- **Gear Paper-Doll**: Arranges equipped armor, jewelry, and primary/backup weapons by slot with shared ESO item quality colors, neutral armor-weight/type tags, and a central **Gear Summary** (active set piece counts, quality mix, weight/type totals, and traits). Click any slot to inspect its trait, enchantment, and level/CP.
- **Appearance**: Lists your character's active Outfit slot and equipped cosmetic collectibles (costume, hat, hair, skin, markings, and polymorph).

## Active Mount & Non-Combat Pet {#active-mount-non-combat-pet}

- **Active-Only Scanning**: During character scans, Mundus Advisor captures only each character's single currently active **Mount** and single currently active **Non-Combat Pet**—never your full mount or pet collections.
- **Unified Hero & Roster Badges**: When active, your character's **Active Companion**, **Active Mount**, and **Non-Combat Pet** appear together as unified badges in the hero banner (pairing a shared category icon with the item's thumbnail or companion bust, label, and name) and as matching compact category-icon badges on each character's roster card. Characters without an active item omit that badge instead of showing empty placeholders.
- **In-Game Reference Icons & Privacy**: Mount and non-combat pet thumbnails load from `eso-hub.com` only when **Load Remote Addon Media** (`remote_media`) is enabled in **Settings -> Privacy**. When disabled, Mundus keeps the category icons, bundled local companion portraits, and item names visible with zero outbound requests.
- **Per-Character Show/Hide Option**: Use the **Hide** button next to the hero badges to hide the active mount and non-combat pet badges for an individual character without affecting the rest of your roster. Click **Show Active Mount & Pet** on that character at any time to restore them.
- **CLI Inspection**: View active mounts and pets in the terminal via `mundus-cli characters show "<name>"` or add `--show-mount-pet` to `mundus-cli characters list`.

## Companions & Companion Gear Paper-Doll {#companions}

- **Unified Companion Badge**: Once a character is scanned in-game with the latest **Mundus Advisor** Characters module, any currently summoned companion appears alongside their active mount and non-combat pet as a unified badge on both the roster card and hero banner (with their portrait bust and combat level in the hero badge, clickable to jump directly to the **Companions** tab), as well as in the Overview tab summary.
- **Per-Character Companion Ownership Roster (Owned vs. Not Owned)**: The **Companions** tab tracks which companions each individual character actually owns (`Owned`) versus those they have not yet unlocked (`Not Owned`), with `All`, `Owned`, and `Not Owned` filters. Account-wide collectibles unlocked by another character never falsely mark a companion as owned—or copy their gear and level—onto characters that have not completed that companion's quest, and unscanned characters remain labeled **Unscanned**.
- **Saving In-Game Companion Scans**: ESO only writes `MundusAdvisor.lua` to disk when you run `/reloadui`, switch zones, or log out. In `Settings -> AddOns -> Mundus Advisor - Character Showcase`, you can click **Scan Character & Companion Now (`/mundusscan`)** for a quick chat summary or **Scan & Save to Disk (Reload UI)** to flush your companion's gear and level immediately. Mundus Desktop watches `MundusAdvisor.lua` and refreshes automatically once saved.
- **Companion Gear Paper-Doll & Shared ESO Quality Colors**: Displays all 12 companion equipment slots (`Head`, `Shoulders`, `Chest`, `Hands`, `Waist`, `Legs`, `Feet`, `Necklace`, `Ring 1`, `Ring 2`, `Main Hand`, `Off Hand`), **Combat Level** progress (`Level X / 20` with `Max` badge at 20), explicit **trait labels** (`Quickened`, `Vigorous`, `Bolstered`, etc.), quality and trait summaries, and the same ESO item quality colors used on your character's Gear Paper-Doll:
  - **Fine (Green)**: Emerald Green
  - **Superior (Blue)**: Sky Blue
  - **Epic (Purple)**: Purple
  - **Legendary (Gold)**: Gold / Amber
  Armor weight (**Light**, **Medium**, **Heavy**) and gear type (**Jewelry**, **Weapon**, **Shield**) are displayed independently as neutral tags so item quality colors always remain accurate. Companion roster cards and the Companion Gear panel also display bundled local portraits for each ESO companion regardless of remote-media privacy settings. Summoning an owned companion once updates their worn gear and highest level across every character on your account that also owns that companion.

## Character Portraits & Auto-Capture {#portraits}

ESO provides no API to export 3D character models or slider values, so Mundus layers portraits in priority order:

1. **Manual Portrait**: Any image you choose from your ESO `Screenshots` folder or browse from disk. Manual portraits are never overwritten by automatic captures.
2. **Auto-Captured Screenshot**: Captured in-game via Mundus Advisor according to your chosen **Portrait Capture Mode** in the addon's settings:
   - **Hotkey (Default)**: Bind a key in ESO's Controls menu to frame your character cleanly, hide the HUD briefly, take a screenshot, and hand it off to Mundus automatically.
   - **Automatic on Login**: Captures once per day per character after loading completes (skipping combat, mounts, and open menus).
   - **Off**: Disables automatic capture.
3. **Default Portrait**: Original race-and-gender illustrations (including unvisited alts on an account once Mundus Advisor has run on any character on that account), with a secondary **Use Class Emblem** option in the portrait picker if you prefer the non-bust class/alliance icon.

## Character Tags, Roles & Auto-Switch Profiles {#roles-environments-and-auto-switch}

Organize your roster with structured or free-form **Character Tags** right from each character's header:

- **Tag Cloud & Quick Editor**: Assigned tags display cleanly as an inline tag cloud in the character header. Click **Edit** (or **Add tags** on untagged characters) to reveal the tag editor, and click **Done** when finished.
- **Suggested & Custom Tags**: Assign namespace presets like `role:dps`, `role:healer`, `role:tank`, `environment:pve`, `environment:pvp`, or plain tags like `main`, `alt`, `crafter`, and `trial-ready`. Legacy Role and Environment labels are preserved automatically as `role:*` and `environment:*` tags.
- **Roster Filtering & Badges**: Character tags appear as color-coded pills on each roster card and can be combined with the **Tag Filter** dropdown (including **Untagged**) above the left rail to quickly narrow down characters.
- **Profile Auto-Linking & Optional Switching**: Addon Profiles can declare **Auto-Link Character Tags** (`Match ALL` or `Match ANY`) in **Manage Linked Characters** so matching characters link automatically unless overridden by a manual character link. Optional **Auto-Switch on Tag Changes** (off by default in the **Auto-Switch** modal) writes the resolved profile strictly to that character's scope (`char:...`) when enabled.

## Privacy & Local Storage {#privacy}

- All character snapshots, screenshots, and stored portraits stay strictly on your machine.
- Optional gear and collectible item icons load from `eso-hub.com` only when **Load Remote Addon Media** (`remote_media`) is enabled in **Settings -> Privacy**. When disabled, Mundus displays local slot silhouettes with zero outbound requests.

## Command Line Parity {#cli}

```bash
# List all characters (or filter by tag or untagged, optionally showing mount & pet columns)
mundus-cli characters list
mundus-cli characters list --show-mount-pet
mundus-cli characters list --tag role:dps --tag environment:pve
mundus-cli characters list --untagged

# Add, remove, replace, or clear character tags
mundus-cli characters tag "Valmorian" --add role:healer --add environment:pve
mundus-cli characters tag "Valmorian" --remove main
mundus-cli characters tag "Valmorian" --set "role:tank,trial-ready"
mundus-cli characters tag "Valmorian" --clear

# Configure optional off-by-default Auto-Switch on tag changes
mundus-cli characters auto-switch status
mundus-cli characters auto-switch map "healer+pve" "Trial Healer"
mundus-cli characters auto-switch enable
mundus-cli characters auto-switch disable

# Inspect a character's overview (including active mount & pet), gear, stats, or companions
mundus-cli characters show "Valmorian"
mundus-cli characters show "Valmorian" --section gear
mundus-cli characters show "Valmorian" --section stats
mundus-cli characters show "Valmorian" --section companions
mundus-cli characters show "Valmorian" --section companion-gear

# Manage portraits from the CLI
mundus-cli characters screenshots
mundus-cli characters portrait set "Valmorian" "Screenshot_20261115.png"
mundus-cli characters portrait set-emblem "Valmorian"
mundus-cli characters portrait capture-status
mundus-cli characters portrait clear "Valmorian"
```
