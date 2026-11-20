---
id: dashboard-and-vendors
title: "Dashboard & Weekly Reset Tracker"
category: getting-started
summary: "Command Center overview, default starting page selection, and tracking rotating weekly vendor stocks."
tags: [dashboard, weekly-vendors, reset, golden-vendor, luxury-furnisher, filer-ool, tel-var, scribing]
relatedViews: [dashboard, installed, settings]
cliCommand: mundus-cli vendors --help
order: 5
---

# Dashboard & Weekly Reset Tracker

The **Dashboard** serves as your primary Command Center in Mundus, providing an instant summary of installed addons, pending updates, active ESO environments, and the rotating weekly vendor stock.

---

## Dashboard Overview

The Command Center features a widget-based layout with modular cards:

1. **Addon Inventory & Updates**: Quickly see total installed addons, pending updates, and trigger a one-click scan or update.
2. **Active Environment**: Displays the current ESO scope (`Live`, `PTS`, or custom environment) and directs you to profile loadouts.
3. **Data Protection**: Tracks your SavedVariables snapshots and local/cloud backup status with a one-click **Quick Snapshot** action.
4. **Weekly Reset Tracker**: Displays active vendor inventories, locations, and real-time countdown timers.

### Customizing Visible Cards

The Command Center is powered by Mundus's modular widget framework:
- **Card Sizing**: Click the `1x` (compact, single column), `2x` (wide, two columns), or `Full` (spans all columns) pills on any card to tailor its size to your display.
- **Reordering**: Drag widgets by their header drag handle or use the up (&uarr;) and down (&darr;) buttons to reorder cards on the grid.
- **Toggle Cards**: Click **Customize Dashboard** in the top-right corner to toggle any card on or off (e.g. Addon Inventory, Active Environment, Data Protection, Weekly Reset Tracker, Load Impact, and Task Queue).
- **Reset Layout**: Click **Reset to Defaults** at any time to restore the standard layout.
- **Interactive Tour**: Click **Tour** in the view header to run a guided spotlight walkthrough highlighting key command center widgets and features.

---

## Choosing Your Starting Page

When first installing or upgrading to a version of Mundus featuring the new Dashboard, a prompt will automatically appear welcoming you and allowing you to choose your preferred starting view (Dashboard, My Addons, Browse Catalog, etc.).

If you prefer jumping straight to your addon list, catalog browser, or role profiles, you can also configure your landing page at any time:

1. Open **Settings** &rarr; **General**.
2. Locate the **Startup & Navigation** section.
3. Select your preferred view under **Default Starting Page** (`Dashboard`, `My Addons`, `Browse Addons`, `Impact Analysis`, `Backups`, `Profiles`, or `Task Queue`).

---

## Weekly Reset Tracker

The Weekly Reset Tracker automatically surfaces rotation inventories, vendor locations, and live-ticking reset countdowns for the 6 rotating vendors in *The Elder Scrolls Online*:

### Tracked Vendors & Reset Schedules

| Vendor | Location | Reset Schedule | Currencies Accepted | Typical Stock |
| :--- | :--- | :--- | :--- | :--- |
| **Adhazabi Aba-daro** *(The Golden)* | Cyrodiil Alliance Border Gates | **Weekend:** Saturday 00:00 UTC &ndash; Monday 12:00 UTC | Gold, Alliance Points (AP) | Gold Monster helms/shoulders, CP160 overland/dungeon jewelry |
| **Dalvin Lindres** *(The Golden's Assistant)* | Cyrodiil Alliance Border Gates | **Weekend:** Saturday 00:00 UTC &ndash; Monday 12:00 UTC | Gold, Alliance Points (AP) | Additional Cyrodiil PvP set jewelry during overflow rotations |
| **Zanil Theran** *(Luxury Furnisher)* | Cicero's Food & General Goods (Hollow City, Coldharbour) or Belkarth Festival Grounds (Craglorn) | **Weekend:** Saturday 00:00 UTC &ndash; Monday 12:00 UTC | Gold | Exclusive luxury furniture, statues, exotic flora |
| **Filer Ool** | Infinite Archive Index, Apocrypha | **Weekly:** Tuesday 10:00 UTC | Archival Fortunes | Antiquity leads, class scripts, style pages, companion boxes |
| **Tel Var Equipment Merchant** | Imperial City Sewer Bases | **Weekly:** Tuesday 10:00 UTC | Tel Var Stones | Imperial City monster gear lockboxes, powerful jewelry |
| **Chronicler Firandil** *(Script Merchant)* | The Scholarium, Eyevea | **Weekly:** Tuesday 10:00 UTC | Gold | Scribing scripts (Focus, Signature, Affix) and Grimoires |

---

## Filtering & Historical Rotations

- **Unified Search & Filter**: Use the persistent toolbar to filter items across Current Inventory, Archive, and Watchlist by item name, set name, category, vendor, or currency (Gold, AP, Tel Var, Archival Fortunes).
- **Unowned Only Filter**: Toggle the **Unowned Only** button in the toolbar to instantly hide items you already own, have learned, or have collected in your Stickerbook.
- **Interactive Item Cards**: Click any item card to slide down a detailed drawer showing ESO-Hub tooltips, set bonuses `(1 item)`–`(5 items)`, furnishing dimensions, scribing effects, and direct links.
- **Vendor Debut & New in ESO Badges**: Items that have never before been sold by a vendor receive a `★ Vendor Debut` badge. Items released in recent game updates/DLCs receive a `New in ESO (U44)` badge. The slide-down drawer shows total historical appearance counts and the last appearance date.
- **Owned Item Detection**: Mundus automatically checks your local `SavedVariables/` files (supporting *Mundus Advisor*, *Inventory Insight*, *Character Knowledge*, and *Item Set Browser*) to display `✓ Collected`, `✓ In Bags`, or `✓ Learned` badges. You can also click any item's badge to manually mark or unmark it as owned.
- **Archive Tab**: Browse past weeks' rotations organized by vendor and cycle. Each historical item card displays a muted **Historical Price** indicator and includes full slide-down details and star controls.

---

## Item Watchlist & Notifications

Never miss a monster helm or scribing script you have been waiting for:

1. Click the **Star (★)** icon next to any item in Current Inventory or the Archive, or type a pattern (e.g., `Zaan`, `Affix Script`, `Lead:`) in the **Watchlist** tab.
2. In the **Watchlist** tab, items currently sold by a weekly vendor are highlighted under **Available This Week (In Stock)** with live vendor pricing, location, and reset countdowns.
3. Whenever a weekly vendor arrives with an item matching your watchlist, Mundus surfaces a match indicator on the sidebar and triggers a native desktop notification (when notifications are enabled).

---

## Privacy & Opt-Out Controls

In alignment with Mundus's strict Privacy Framework:

- All network requests for weekly vendor rotations are governed by the `weekly_vendors` privacy service.
- If you opt out in **Settings &rarr; Privacy**, Mundus completely halts external queries at the transport level.
- When opted out, the Dashboard displays an unobtrusive privacy banner that can be enabled with one click or hidden permanently.
- The deterministic reset countdown schedules and offline vendor locations remain fully accessible even while disconnected.

---

## CLI Usage

Track vendors and manage your watchlist from `mundus-cli`:

```bash
# View vendor locations and reset countdowns (offline-friendly)
mundus-cli vendors status

# List current items from all rotating vendors
mundus-cli vendors list

# Filter for unowned items only
mundus-cli vendors list --unowned-only

# Filter for monster sets or specific vendors
mundus-cli vendors list --vendor golden_vendor --currency alliance_points

# Manually mark an item as owned or unowned
mundus-cli vendors own "Zaan's Helm"
mundus-cli vendors unown "Zaan's Helm"

# Add an item to your reset watchlist
mundus-cli vendors watch add "Zaan"

# View your active watchlist
mundus-cli vendors watch list

# Export latest vendor rotations to Mundus Advisor
mundus-cli vendors export-advisor
```

---

## Weekly Vendors on the Web

You can also browse current and historical weekly vendor rotations from any browser without opening Mundus Desktop at **https://apps.bherville.com/mundus/vendors/**:

- **Live & Historical Views**: Switch between **Current Inventory** and **Historical Rotations** across all six tracked ESO vendors.
- **Search & Multi-Facet Filters**: Filter items by name, set, vendor, category, currency, quality, slot/type, or **Debut / New Only**, and share filtered views via URL query parameters.
- **Same Public Feed**: Powered by the exact same `apps.bherville.com` vendor feed used by Mundus Desktop and `mundus-cli` (local SavedVariables ownership badges and desktop watchlists remain exclusive to the desktop app and CLI).

---

## In-Game Tracker (Mundus Advisor)

When the **Mundus Advisor** addon (with the `weekly-reset` module) is installed in your ESO `AddOns` folder, Mundus automatically keeps your in-game tracker synchronized with the newest fetched vendor rotations:

- **Automatic Sync**: Whenever Mundus fetches or refreshes Weekly Vendor data, it writes `Data/WeeklyResetOverride.lua` inside your configured `MundusAdvisor/modules/weekly-reset` directory if **Mundus Advisor Local Data Sync** is enabled in **Settings &rarr; General**.
- **In-Game Ownership Detection**: Scanning characters, banks, craft bag, housing storage, collectibles, achievements, or Scribing unlocks in Mundus Advisor (`MundusAdvisor.lua`) automatically feeds **✓ In Bags**, **✓ Collected**, and **✓ Learned** ownership badges back into Mundus Desktop and CLI (including Scribing Grimoires, Focus/Signature/Affix Scripts, and ESO Script Mastery achievements).
- **Manual & CLI Sync**: You can run `mundus-cli vendors export-advisor` (or `--path` to target a custom AddOns folder) at any time, or disable local file exports in **Settings &rarr; General**.
