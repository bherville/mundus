---
id: settings-and-configuration
title: "Settings & Configuration"
category: settings-config
summary: "Appearance, game directories, rate limits, and suppressed prompts."
tags: [settings, appearance, theme, language, directory, rate-limit, orphans, reset]
relatedViews: [settings]
cliCommand: mundus-cli context list
order: 70
---

# Settings & Configuration

The **Settings** view (`mundus://view/settings`) provides centralized control over application behaviors, appearance, rate limits, and system paths.

## Appearance

In **Settings -> Appearance** (`mundus://view/settings/appearance`):

- **Themes**: Choose between System Default, Dark ESO Navy, High-Contrast Gold, or Light mode.
- **Language**: Switch display language between **English** and **Deutsch** (German).

## Account & Cloud Sync {#mundus-account}

In **Settings -> Account & Sync** (`mundus://view/settings/account`), you can sign in with Google, read-only GitLab, or Microsoft, manage your `@handle` recovery keys and active device sessions, configure one or more Cloud Sync destinations (Google Drive, Microsoft OneDrive, Dropbox, S3, Azure Storage Account, or Local), toggle which data categories sync, and configure client-side Zero-Knowledge Encryption. See the full [Mundus Account & Cloud Sync Settings](mundus-account) and [Cloud Sync & Version History](backups-and-cloud) guides.

## Automation and Prompts

In **Settings -> General** (`mundus://view/settings/general`):

- **Automatically Check For Updates**: Toggles background update scans at application startup.
- **Desktop Notifications**: Enables native OS system alerts when long-running queue tasks complete.
- **What's New Dialog**: Toggle whether to show the release notes dialog automatically when updating to a new version.
- **Reset Suppressed Prompts**: Reset all opt-in `"Never Show Again"` choices across the application.

## Game Directories & Contexts {#directories-and-contexts}

In **Settings -> Game Directories** (`mundus://view/settings/directories`):

- **Manage Contexts**: Add, edit, or delete ESO installation profiles.
- **Addon Directory**: Path to your `AddOns` folder (e.g. `Documents/Elder Scrolls Online/live/AddOns`).
- **SavedVariables Directory**: Custom path for settings files (defaults to `live/SavedVariables`).
- **Auto-Detect**: Scans available hard drives for existing Elder Scrolls Online installations.

## Queue & Rate Limits {#queue-and-rate-limits}

In **Settings -> Advanced** (`mundus://view/settings/advanced`):

- **Concurrent Downloads**: Number of addons downloaded simultaneously (default: 3).
- **Concurrent Update Checks**: Maximum parallel update queries (default: 3).
- **Update Check Delay**: Millisecond delay between spawned update checks to respect ESOUI rate limits.

## AI / MCP Integration {#ai-mcp-integration}

In **Settings -> Advanced -> AI / MCP Integration**, you can connect external AI agents (Claude, Gemini CLI, ChatGPT, Cursor) via the Model Context Protocol (MCP):

- **Enable Local MCP HTTP Server**: Opt-in localhost-only (`127.0.0.1`) Streamable HTTP server protected by a `crypto/rand` Bearer token.
- **Allow AI Write Actions**: Opt-in toggle permitting AI clients to enable/disable, install, or update addons, create backups, and apply profiles (disabled by default).
- **Client Quick Setup**: Copy-ready configuration snippets for Claude Desktop/Code, Gemini CLI, and Streamable HTTP clients. See the full [AI Agent Integration (MCP)](ai-mcp-integration) guide for details.

## Orphaned Libraries

Addons frequently require shared libraries. When you uninstall an addon, its dependencies may remain in your folders:

1. Open **Settings -> Advanced**.
2. Under **Orphaned Libraries**, Mundus analyzes your active dependency graph.
3. If any libraries are no longer referenced by any installed addon, click **Clean Up Orphans** to safely remove them.

## Resetting Addon Links

If your local database becomes inconsistent due to external file modifications:

1. Open **Settings -> Advanced**.
2. Click **Reset All Addon Links**.
3. This clears all manual links and custom update ignore flags, and queues a fresh scan of your local addon directory.
