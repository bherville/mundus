---
id: managing-addons
title: "Managing Addons"
category: addons
summary: "Browsing catalogs, dependencies, updates, conflicts, and linking."
tags:
  [addons, browse, install, updates, dependencies, conflicts, esoui, catalog]
relatedViews: [installed, browse]
cliCommand: mundus-cli install <id-or-url>
order: 20
---

# Managing Addons

Mundus makes it easy to find, install, update, and manage The Elder Scrolls Online addons from ESOUI and the Mundus Catalog.

## Installed Addons

The **My Addons** view (`mundus://view/installed`) displays all addons currently present in your active game directory:

- **Sorting**: Sort by `Needs Attention` (addons with pending updates, missing dependencies, or unmanaged conflicts), `Addon Name`, `Category`, or `Status`.
- **Search & Filters**: Type free text or structured tags (`tag:essential`, `t:role:tank`, `has:tags`, `tag:none`, `cat:Combat`, `has:update`, `is:disabled`, `source:mundus`, `source:esoui`) into the search bar, or use the **Category**, **Author**, **Source**, and **Tags** filter dropdowns.
- **Toggle Enabled/Disabled**: Click the switch on any addon card to enable or disable it for the currently selected scope.

> [!NOTE]
> Addon enable/disable toggles modify your active `AddOnSettings.txt` file directly. Always close ESO before modifying loadouts to avoid the game overwriting your settings on logout.

## Addon Tags & Source Metadata {#addon-tags}

Group and filter installed addons across loadouts using both automatic **Source Metadata Tags** and your own custom **User Tags**:

- **Source Metadata Tags**: Read-only dashed pills automatically derived from an addon's catalog category (such as `category:combat`), library status (`type:library`), or upstream Mundus Registry tags.
- **Custom User Tags**: Open any installed addon's **Details Modal** to attach personal tags like `essential`, `heavy`, `role:tank`, or `environment:pvp`. Custom tags are persisted locally and synchronized cleanly across backups.
- **Clicking & Bulk Actions**: Click any tag pill on an addon card or choose a tag from the **Tags** dropdown filter in **My Addons** to focus on matching addons and bulk-click **Enable Tagged** or **Disable Tagged** for the active scope or profile.

CLI equivalents:

```bash
# Assign or inspect addon tags
mundus-cli tag CombatMetrics --add essential --add environment:pve
mundus-cli list --tag role:tank
mundus-cli list --untagged

# Bulk enable or disable all addons matching a user or source tag
mundus-cli enable --tag type:library --scope default
mundus-cli disable --tag environment:pvp --scope "char:NA Megaserver-Crafter"
```

## Browsing Catalogs

Open the **Browse** view (`mundus://view/browse`) to explore online addons:

- **Featured & Categories**: Filter addons by popular categories such as Combat, Bags & Inventory, Maps & Compass, and User Interface.
- **Search**: Search by title, author, or keywords.
- **Install from URL or ID**: Paste an ESOUI URL (e.g. `https://www.esoui.com/downloads/info1234-Name.html`) or ID directly into the search bar to install.

CLI equivalent:

```bash
mundus-cli install 1234
```

## Dependency Resolution {#dependencies}

Many ESO addons depend on shared community libraries (such as `LibAddonMenu-2.0` or `LibCustomMenu`).

- **Automatic Prompts**: When installing an addon with declared dependencies, Mundus displays the **Dependency Confirmation Modal** allowing you to review and install missing libraries in a single click.
- **Missing Dependency Banner**: If an installed addon is missing a required library, Mundus flags it with a bright warning badge in **My Addons** with a direct "Install Missing" action.

## Unmanaged Addons & Conflicts {#unmanaged-and-conflicts}

When you manually drop files into your `AddOns` folder or migrate from another manager, addons may appear as **Unmanaged**:

- **Linking Wizard**: Click **Resolve Unmanaged** in the top action menu to launch the smart linking wizard. Mundus analyzes folder names, addon titles, and ESOUI archive directory structures (`UIDir`) to match local folders with catalog items with high precision.
- **Folder Conflicts & Self-Healing**: If two addons claim the same folder name or duplicate IDs, Mundus automatically isolates the collision, retains the primary canonical addon, and restores the others to unmanaged status.
- **Unlinking Addons**: If an addon was incorrectly linked to a remote catalog entry, you can restore it back to an unmanaged local addon at any time:
  - From the UI: Open the three-dot action menu on the addon card or the Addon Details Modal, and select **Unlink Addon**.
  - From the CLI: Run `mundus-cli unlink <folder-or-id>`.

CLI equivalent:

```bash
# Unlink a mistakenly linked addon
mundus-cli unlink MyAddonFolder
```

## Updating and Pinning

Mundus can automatically scan for addon updates on launch or on demand:

- **Check Updates**: Click **Check Updates** in the top bar of **My Addons**.
- **Update All**: Click **Update All** to download and install all available updates sequentially through the background task queue.
- **Pinning / Ignoring Updates**: If a new version introduces an issue, open the **Addon Details Modal** and choose "Ignore Updates" to pin the current version.

CLI equivalent:

```bash
# Check for updates without installing
mundus-cli update --dry-run

# Update all outdated addons
mundus-cli update
```

## Following Authors

In the **Addon Details Modal** or **Author Details Modal**, click **Follow Author** to track your favorite addon developers.

- Use the search filter `following:true` in both My Addons and Browse to quickly highlight addons by creators you follow.

## Export and Import

Share your addon setup across machines, with guildmates, or with an AI assistant:

- **Export**: Click the menu in **My Addons**, open **Share Addon List -> Export**, and choose one of the available formats:
  - **Copy AI Summary (Markdown)** / **Export as AI Summary (Markdown)**: Generates a compact, token-efficient Markdown summary of your installed addons, statuses, tags, and dependency health while omitting lengthy changelogs, descriptions, and full local directory paths—ideal for pasting or uploading to an AI assistant.
  - **Export as JSON**: Saves the complete addon manifest including full metadata and changelogs for backups or tooling.
  - **Export as CSV**: Saves a flat spreadsheet-compatible table of installed addons.
- **Import Wizard**: Select **Import Addons** and upload a JSON manifest. The **Import Wizard** previews all items and lets you select which addons and libraries to install.
- **One-Click Share Links**: You can also share and open `mundus://addon/<id>` and `mundus://list/<ids>` URLs directly.

CLI equivalents:

```bash
# Export a compact AI-friendly Markdown summary to stdout or a file
mundus-cli export --format markdown
mundus-cli export -F markdown -f addons-ai-summary.md

# Export full JSON or CSV manifests
mundus-cli export -F json -f addons.json
mundus-cli export -F csv -f addons.csv
```

## Uninstalling Addons {#uninstalling}

To uninstall an addon:

1. Click the trash can icon on the addon card (or right-click the addon card and choose **Uninstall...**).
2. Choose whether to remove only the main addon folder or also remove its private sub-folders.
3. To clean up leftover libraries that are no longer used by any installed addon, visit **Settings -> Advanced** (`mundus://view/settings/advanced`) and click **Clean Up Orphans**.

## Right-Click Quick Actions {#context-menu}

Right-click any addon card in **My Addons**, **Browse**, or the **Author Details** modal to open a quick context menu with relevant actions:

- **Install / Update**: Quickly install available addons or apply pending updates.
- **Enable / Disable**: Toggle an installed addon on or off without opening its details.
- **Open Local Folder / View Website / View Author**: Jump straight to the addon's folder on disk, its web page, or its author's catalog.
- **Share & Manage**: Copy a share link, share with a friend (when Social Sharing is enabled), ignore or re-enable updates, unlink, reinstall, or uninstall.
