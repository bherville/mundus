---
id: getting-started
title: "Getting Started"
category: getting-started
summary: "Installation, environment setup, auto-detection, and Minion migration."
tags: [setup, wizard, live, pts, directories, minion, contexts]
relatedViews: [setup, installed, settings]
cliCommand: mundus-cli context list
order: 10
---

# Getting Started with Mundus

Mundus is a fast, privacy-focused, cross-platform addon manager for The Elder Scrolls Online (ESO). It combines instant search, safe background queueing, dependency resolution, role-based profiles, and optional peer-to-peer social sharing.

## Overview

Mundus works by reading and managing your ESO `AddOns` and `SavedVariables` folders. Unlike legacy managers, Mundus does not require invasive tracking or ad networks, operates completely offline when requested, and provides full CLI parity via `mundus-cli`.

Key features include:
- **Instant Search & Tag Filtering**: Fast multi-tag query syntax (`author:`, `category:`, `depends:`, `has:update`).
- **Scopes & Role Loadouts**: Manage addon states globally, per-account, or per-character, and link characters to role profiles.
- **Dependency Resolution**: Automatic detection of required libraries and clean uninstallation of orphaned libraries.
- **Cloud Sync & Version History**: Automatic multi-machine synchronization of `SavedVariables`, addon manifests, loadout profiles, and preferences with Google Drive, OneDrive, Dropbox, S3, or Azure Storage, optional client-side AES-256-GCM encryption, and rolling recovery snapshots.
- **Privacy First**: Strict transport-level opt-outs and user consent for all external network requests.

## First Run Setup

When you launch Mundus for the first time, the 3-step **Setup Wizard** guides you through:

1. **Game Folders**: Specify your ESO `AddOns` folder path (e.g., Live, PTS, or custom directories).
2. **Account & Cloud Sync (Optional)**: Restore your `SavedVariables`, addons, and profiles from an existing machine (via Google, GitLab, Microsoft, Google Drive, OneDrive, Dropbox, S3, Azure Storage, or Recovery Key) or choose what categories and encryption settings to use on a new setup.
3. **Privacy & Network Preferences**: Review and configure external network features (Cloud Sync, Mundus Account, auto-updates, URL shortening, remote media, social sharing).

> [!TIP]
> You can re-run directory detection or adjust settings at any time in **Settings -> Game Directories** or by pressing `Ctrl`+`,`.

## Auto-Detecting Game Environments {#auto-detect}

If you aren't sure where your ESO addons folder is located, Mundus includes an automatic drive scanner:

1. Open **Settings -> Game Directories** (`mundus://view/settings/directories`).
2. Click **Auto-Detect**.
3. Select which system drives to scan (e.g., `C:`, `D:` on Windows, or `/` on macOS Apple Silicon and Linux) and click **Scan Selected Drives**.
4. Mundus checks standard Elder Scrolls Online document paths (including OneDrive-redirected folders on Windows, iCloud Drive Documents and `~/Documents/Elder Scrolls Online` on macOS, and Steam Proton/native folders on Linux) for both **Live** and **PTS** environments.

CLI equivalent:
```bash
mundus-cli context auto-detect
```

## Minion Migration

If you are migrating from the Minion addon manager:

1. Open **Settings -> General** (`mundus://view/settings/general`).
2. Under **Minion Migration**, click **Import from Minion**.
3. Locate your `minion.xml` configuration file (typically in `~/.minion/` or `%USERPROFILE%\.minion\`).
4. Mundus will parse your existing installed addons and queue metadata matching tasks automatically without re-downloading files.

## Sidebar Navigation {#sidebar-navigation}

Mundus organizes the left sidebar from top to bottom by workflow frequency and lifecycle tier, grouping related destinations under collapsible dropdown menus:

- **Dashboard**: Your landing hub with addon status, quick actions, and weekly vendor resets.
- **Addons** *(expanded by default)*: **My Addons** (with your pending update badge) and **Browse**.
- **Characters & Profiles** *(expanded by default)*: **Addon Profiles** and **Characters**.
- **Cloud Sync**: Direct top-level access to your SavedVariables snapshots, version history, and sync status indicator.
- **Tools & Maintenance** *(collapsed by default)*: **Impact Analysis** and **Task Queue** (with your active task count badge).
- **Footer Utilities & Support**: **Mundus Account**, **Inbox** (when Social Sharing is enabled), **Settings**, and the collapsible **Help & Info** menu (**Help & Guides**, **Feedback**, and **About**).

When a group is collapsed, pending update or task badges roll up onto the parent header so you never miss alerts. Navigating directly to any hidden item automatically expands its parent group, and your expand/collapse preferences are saved across launches.

You can also customize the sidebar layout to fit your screen:
- **Auto-Sizing**: By default, the sidebar automatically sizes itself to fit your navigation labels without cutting off text.
- **Drag to Resize**: Drag the right border of the sidebar to make it wider or narrower, or double-click the border to reset back to auto-fit. Your custom width is remembered and automatically adapts if you resize the application window.
- **Icon-Only Rail**: Click the collapse button at the top of the sidebar (or press `Ctrl+B` / `Cmd+B`) to collapse the sidebar into a compact icon-only rail. In rail mode, clicking any grouped section icon opens a flyout menu with its items, and your collapsed preference is remembered across launches.

## Managing Multiple Contexts

Mundus supports multiple game installations simultaneously (e.g., Live, PTS, EU, or custom test folders):

- **Sidebar Context Switcher**: Click the dropdown at the top of the left sidebar to instantly switch between configured contexts.
- **Command Line**:
  ```bash
  # List all configured contexts
  mundus-cli context list

  # Switch active default context
  mundus-cli context use PTS

  # Run a single command against a specific context
  mundus-cli -c PTS addons list
  ```

## Exploring Your Character Showcase {#character-showcase}

Once you have installed **Mundus Advisor** and logged into your Elder Scrolls Online characters, open the **Characters** page (`mundus://view/characters`) to browse their stats, equipped gear paper-doll, active cosmetics, and portraits. See [Character Showcase](characters#overview) for details.

## Right-Click Context Menus {#context-menus}

Mundus supports native-feeling right-click context menus throughout the desktop app:

- **Text Editing & Clipboard**: Right-click any text input, search bar, selected text, or link to access **Cut**, **Copy**, **Paste**, **Select All**, and **Copy Link Address**.
- **Contextual View Actions**: Right-click addon cards, profiles, backups, queue tasks, or sidebar navigation items for instant shortcuts tailored to that item.
