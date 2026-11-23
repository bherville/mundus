---
id: cli-reference
title: "CLI Reference"
category: cli-reference
summary: "Complete command line reference, subcommands, and flags for mundus-cli."
tags: [cli, terminal, automation, headless, flags]
relatedViews: [installed, queue, settings]
cliCommand: mundus-cli --help
order: 90
---

# CLI Reference (`mundus-cli`)

Mundus provides a fully featured, high-performance command line interface (`mundus-cli`) providing complete parity with the desktop application. It can be run interactively or in headless / CI environments.

> [!NOTE]
> All CLI commands support standard tabular output by default, as well as machine-readable `--output json` and `--output yaml` formats.

## Global Flags

The following flags apply to all `mundus-cli` commands:

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--output` | `-o` | `table` | Output format (`table`, `json`, `yaml`) |
| `--context` | `-c` | "" | Override the active ESO context/environment |
| `--verbose` | `-v` | `false` | Enable verbose debug logging |
| `--log` | | `false` | Enable file/stdout logging |
| `--log-path` | | "" | Custom log file path |
| `--log-format` | | `text` | Format of logs (`text` or `json`) |
| `--log-level` | | `info` | Log level (`debug`, `info`, `warn`, `error`) |

## `mundus-cli account`

Manage your Mundus Account and linked identity providers

Sign in to your Mundus Account with Google, GitLab, or Microsoft, link an existing social @handle, and manage linked sign-in providers.

```bash
mundus-cli account
```

## `mundus-cli account link`

Link an additional sign-in provider (Google, GitLab, or Microsoft) to your Mundus Account

```bash
mundus-cli account link [google|gitlab|microsoft]
```

## `mundus-cli account link-handle`

Link your existing legacy social @handle onto your Mundus Account

```bash
mundus-cli account link-handle
```

## `mundus-cli account login`

Sign in to your Mundus Account via browser or device code

```bash
mundus-cli account login [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--device` | - | `false` | Use device authorization code flow (for headless terminals) |
| `--provider` | - | `google` | Identity provider for browser sign-in (google, gitlab, microsoft) |

## `mundus-cli account logout`

Sign out of your Mundus Account on this device

```bash
mundus-cli account logout
```

## `mundus-cli account prefs`

View or update cloud-synced Mundus preferences (timezone and clock format)

```bash
mundus-cli account prefs
```

## `mundus-cli account prefs get`

Show your cloud-synced timezone and clock format preferences

```bash
mundus-cli account prefs get
```

## `mundus-cli account prefs set`

Update your cloud-synced timezone and/or clock format preferences

```bash
mundus-cli account prefs set [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--time-format` | - | "" | Clock format (12h or 24h) |
| `--timezone` | - | "" | IANA timezone identifier (e.g. America/Chicago, Europe/Berlin, UTC) |

## `mundus-cli account status`

Show current Mundus Account sign-in status and linked providers

```bash
mundus-cli account status
```

## `mundus-cli account unlink`

Unlink a secondary sign-in provider from your Mundus Account

```bash
mundus-cli account unlink [google|gitlab|microsoft]
```

## `mundus-cli autolink`

Auto-link unmanaged addons

```bash
mundus-cli autolink [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--concurrency` | `-C` | `3` | Number of concurrent addon queries |

## `mundus-cli backup`

Manage SavedVariables backups, cloud destinations, and version history

```bash
mundus-cli backup
```

## `mundus-cli backup create`

Create a new backup across local and/or selected cloud destinations

```bash
mundus-cli backup create [name] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--destinations` | - | `[]` | Target destination IDs (e.g. local,dest-1,dest-2) |
| `--local-only` | - | `false` | Save backup only to local storage |

## `mundus-cli backup delete`

Delete a backup or version history revision

```bash
mundus-cli backup delete [filename] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--destinations` | - | `[]` | Delete only from the specified destination IDs (defaults to all) |

## `mundus-cli backup destinations`

Configure and manage multiple remote cloud storage destinations (Google Drive, OneDrive, Dropbox, S3, Azure)

```bash
mundus-cli backup destinations
```

## `mundus-cli backup destinations add`

Add or update a cloud storage destination

```bash
mundus-cli backup destinations add [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--azure-account` | - | "" | Azure Storage Account name |
| `--azure-account-key` | - | "" | Azure Storage account key |
| `--azure-auth-mode` | - | `connection_string` | Azure auth mode (connection_string, account_key, sas_token) |
| `--azure-connection-string` | - | "" | Azure Storage connection string |
| `--azure-container` | - | `mundus-backups` | Azure Blob container name |
| `--azure-endpoint` | - | "" | Optional custom Azure Blob endpoint (e.g. Azurite) |
| `--azure-sas-token` | - | "" | Azure Storage SAS token |
| `--client-id` | - | "" | Optional standalone OAuth Client ID / Dropbox App Key |
| `--enabled` | - | `true` | Enable this destination |
| `--id` | - | "" | Optional custom destination ID |
| `--name` | - | "" | Display name for this destination |
| `--prefix` | - | `MundusBackups` | Remote folder / key prefix |
| `--provider` | - | "" | Cloud provider (gdrive, onedrive, dropbox, s3, azure) |
| `--s3-access-key` | - | "" | S3 access key ID |
| `--s3-bucket` | - | "" | S3 bucket name |
| `--s3-endpoint` | - | "" | S3-compatible endpoint URL |
| `--s3-region` | - | `us-east-1` | S3 region |
| `--s3-secret-key` | - | "" | S3 secret access key |
| `--sync` | - | `true` | Include this destination in automatic Cloud Sync |
| `--use-account` | - | `true` | Use linked Mundus Account OAuth token (gdrive/onedrive) |

## `mundus-cli backup destinations auth`

Authenticate an OAuth cloud destination (Google Drive, OneDrive, or Dropbox)

```bash
mundus-cli backup destinations auth [id]
```

## `mundus-cli backup destinations disable`

Disable a cloud destination

```bash
mundus-cli backup destinations disable [id] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--sync` | - | `false` | Update automatic sync flag |

## `mundus-cli backup destinations disconnect`

Clear stored OAuth credentials for a cloud destination

```bash
mundus-cli backup destinations disconnect [id]
```

## `mundus-cli backup destinations enable`

Enable a cloud destination

```bash
mundus-cli backup destinations enable [id] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--sync` | - | `true` | Also enable automatic sync for this destination |

## `mundus-cli backup destinations list`

List all configured cloud destinations

```bash
mundus-cli backup destinations list
```

## `mundus-cli backup destinations remove`

Remove a configured cloud destination

```bash
mundus-cli backup destinations remove [id]
```

## `mundus-cli backup destinations test`

Test connectivity and credentials for a cloud destination

```bash
mundus-cli backup destinations test [id]
```

## `mundus-cli backup list`

List all available backups and sync revisions across local and cloud destinations

```bash
mundus-cli backup list
```

## `mundus-cli backup restore`

Restore a backup or version history revision

```bash
mundus-cli backup restore [filename]
```

## `mundus-cli backup upload`

Upload an existing backup to one or more configured cloud destinations

```bash
mundus-cli backup upload [filename] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--destinations` | - | `[]` | Target cloud destination IDs to upload this backup to |

## `mundus-cli characters`

Inspect your ESO characters, stats, equipped gear, appearance, and portraits

Inspect discovered Elder Scrolls Online characters and showcase snapshots
exported by the Mundus Advisor Characters module, manage local portraits
from your ESO Screenshots directory or custom image files, and organize
characters with flexible tags and automatic addon profile linking.

**Aliases:** `character`, `char`, `chars`

```bash
mundus-cli characters
```

## `mundus-cli characters auto-switch`

Configure optional automatic profile switching when character tags change

```bash
mundus-cli characters auto-switch
```

## `mundus-cli characters auto-switch clear`

Remove all profile tag auto-link rules and legacy mappings

```bash
mundus-cli characters auto-switch clear
```

## `mundus-cli characters auto-switch disable`

Disable automatic profile switching

```bash
mundus-cli characters auto-switch disable
```

## `mundus-cli characters auto-switch enable`

Enable automatic character-scoped profile switching

```bash
mundus-cli characters auto-switch enable
```

## `mundus-cli characters auto-switch map`

Assign character tag rule(s) (e.g. role:dps,environment:pve or dps+pve) onto a saved profile, or 'none' to clear

```bash
mundus-cli characters auto-switch map <tags-or-legacy-key> <profile-id-or-name>
```

## `mundus-cli characters auto-switch status`

Show current auto-switch enabled state and profile tag auto-link rules

```bash
mundus-cli characters auto-switch status
```

## `mundus-cli characters list`

List all discovered and scanned characters

```bash
mundus-cli characters list [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--account` | - | "" | Filter characters by ESO account name (e.g. @Account) |
| `--environment` | - | "" | Shorthand filter by environment (pve, pvp, unassigned) |
| `--role` | - | "" | Shorthand filter by role (dps, healer, tank, unassigned) |
| `--show-mount-pet` | - | `false` | Include active mount and non-combat pet columns in table output |
| `--tag` | - | `[]` | Filter characters having this tag (repeatable, AND filter) |
| `--untagged` | - | `false` | Only show characters with no tags |

## `mundus-cli characters portrait`

Manage character portraits and inspect auto-capture status

```bash
mundus-cli characters portrait
```

## `mundus-cli characters portrait capture-status`

Show Mundus Advisor portrait capture mode and matching status

```bash
mundus-cli characters portrait capture-status
```

## `mundus-cli characters portrait clear`

Remove a custom or auto-captured portrait and restore the default bust

```bash
mundus-cli characters portrait clear <name-or-key>
```

## `mundus-cli characters portrait set`

Set a custom portrait from a file path or ESO screenshot filename

```bash
mundus-cli characters portrait set <name-or-key> <file-or-screenshot>
```

## `mundus-cli characters portrait set-emblem`

Use the non-bust class/alliance emblem icon instead of a portrait bust

```bash
mundus-cli characters portrait set-emblem <name-or-key>
```

## `mundus-cli characters screenshots`

List available screenshots in your ESO Screenshots folder

```bash
mundus-cli characters screenshots
```

## `mundus-cli characters show`

Show detailed character stats, equipped gear, appearance, or companions

```bash
mundus-cli characters show <name-or-key> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--section` | - | `all` | Section to display: all, stats, gear, appearance, companions, companion-gear |

## `mundus-cli characters tag`

Add, remove, set, or clear character tags (supports key:value like role:tank and freeform tags)

```bash
mundus-cli characters tag <name-or-key> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--add` | - | `[]` | Tag to add to the character (repeatable) |
| `--clear` | - | `false` | Clear all tags on the character |
| `--environment` | - | "" | Shorthand alias to set/clear environment:<value> (none, pve, pvp) |
| `--remove` | - | `[]` | Tag to remove from the character (repeatable) |
| `--role` | - | "" | Shorthand alias to set/clear role:<value> (none, dps, healer, tank) |
| `--set` | - | "" | Replace character tags with a comma-separated list |

## `mundus-cli context`

Manage addon contexts

```bash
mundus-cli context
```

## `mundus-cli context add`

Add a new context

```bash
mundus-cli context add [name] [addon_path] [saved_vars_path]
```

## `mundus-cli context auto-detect`

Automatically detect and configure contexts by scanning system drives

Automatically detects ESO Live and PTS addon folders. Pass drive letters (e.g., C: D:) on Windows to specify which drives to scan. If no drives are passed, it checks default available drives.

```bash
mundus-cli context auto-detect [drives...]
```

## `mundus-cli context list`

List all contexts

```bash
mundus-cli context list
```

## `mundus-cli context remove`

Remove a context

```bash
mundus-cli context remove [name]
```

## `mundus-cli context use`

Set the default active context

```bash
mundus-cli context use [name]
```

## `mundus-cli copy-scope`

Copy addon enabled/disabled settings from one scope/profile to another

```bash
mundus-cli copy-scope [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--from` | - | "" | Source scope (global, account:<name>, char:<key>, or profile:<id>) |
| `--sync-characters` | - | `true` | Sync to individual characters if target is global/account |
| `--to` | - | "" | Target scope (global, account:<name>, char:<key>, or profile:<id>) |

## `mundus-cli dependents`

List addons that depend on a specific library

**Aliases:** `dependent`, `deps-by`, `used-by`

```bash
mundus-cli dependents [library-name]
```

## `mundus-cli diagnostics`

Inspect performance impact, error logs, and hook conflicts

Commands to view addon load metrics, inspect runtime Lua error logs, audit hook collisions, and export AI diagnostic reports.

```bash
mundus-cli diagnostics
```

## `mundus-cli diagnostics clear`

Clear recorded diagnostics telemetry history

```bash
mundus-cli diagnostics clear [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--type` | `-t` | `all` | Telemetry to clear: 'errors', 'hooks', 'runtime', or 'all' |

## `mundus-cli diagnostics errors`

List recorded in-game Lua error logs

```bash
mundus-cli diagnostics errors [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--order` | - | `desc` | Sort order: 'desc' or 'asc' |
| `--sort` | - | `date` | Sort criteria: 'date' or 'count' |

## `mundus-cli diagnostics export`

Export a unified AI diagnostic report (Markdown or JSON)

```bash
mundus-cli diagnostics export [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--file` | `-f` | "" | File path to save the diagnostic report |
| `--format` | `-F` | `markdown` | Export format: 'markdown' or 'json' |

## `mundus-cli diagnostics hooks`

Audit recorded hook registrations and collisions

```bash
mundus-cli diagnostics hooks
```

## `mundus-cli diagnostics load`

Analyze load impact metrics for installed addons

```bash
mundus-cli diagnostics load
```

## `mundus-cli diagnostics runtime`

Inspect runtime addon performance, frame spikes, and trends

```bash
mundus-cli diagnostics runtime [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--addon` | - | "" | Filter runtime output by addon name |
| `--event` | - | "" | Filter frame spikes by triggering ESO event name |
| `--limit` | - | `50` | Maximum number of rows to display |
| `--min-ms` | - | `0` | Minimum frame spike duration in milliseconds |
| `--sort` | - | "" | Sort order ('spikes', 'total', 'worst', or 'newest') |
| `--view` | - | `summary` | Runtime telemetry view: 'summary', 'spikes', or 'trends' |

## `mundus-cli disable`

Disable an addon (or all addons matching --tag) globally or for a specific scope/profile

```bash
mundus-cli disable [addon_dir] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--scope` | `-s` | "" | Scope (empty/global, account:<name>, char:<key>, or profile:<id>) |
| `--sync-characters` | - | `true` | Sync to individual characters when disabling globally |
| `--tag` | - | "" | Disable all installed addons matching this tag in the target scope |

## `mundus-cli enable`

Enable an addon (or all addons matching --tag) globally or for a specific scope/profile

```bash
mundus-cli enable [addon_dir] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--scope` | `-s` | "" | Scope (empty/global, account:<name>, char:<key>, or profile:<id>) |
| `--sync-characters` | - | `true` | Sync to individual characters when enabling globally |
| `--tag` | - | "" | Enable all installed addons matching this tag in the target scope |

## `mundus-cli export`

Export installed addons as JSON, CSV, or an AI Summary Markdown document

Exports your installed addons list in full JSON, CSV, or a compact, token-efficient AI Summary Markdown format.

```bash
mundus-cli export [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--file` | `-f` | "" | File path to save the export (writes to stdout if omitted) |
| `--format` | `-F` | `json` | Export format: 'json', 'csv', or 'markdown' (aliases: 'md', 'ai-markdown') |

## `mundus-cli feedback`

Submit bug reports, issues, and feature suggestions with privacy controls

Preview or submit feedback tickets directly from Mundus with automatic version/timestamp tagging and granular opt-out controls for local system metadata.

```bash
mundus-cli feedback
```

## `mundus-cli feedback categories`

List available feedback ticket categories

```bash
mundus-cli feedback categories
```

## `mundus-cli feedback preview`

Preview a formatted feedback ticket and captured metadata disclosure

```bash
mundus-cli feedback preview [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--category` | `-k` | `bug` | Feedback category (bug, issue, suggestion, ui_ux, other) |
| `--contact` | - | "" | Optional @handle or contact note |
| `--description` | `-d` | "" | Detailed description of the bug, issue, or suggestion |
| `--expected` | - | "" | Expected behavior (optional) |
| `--include-diagnostics` | - | `false` | Attach redacted addon counts and recent Lua error summary |
| `--no-system-info` | - | `false` | Omit local operating system and CPU architecture |
| `--no-version-info` | - | `false` | Omit Mundus version and submission timestamps |
| `--steps` | - | "" | Steps to reproduce (optional) |
| `--title` | `-t` | "" | Short summary title for the feedback ticket |

## `mundus-cli feedback submit`

Submit a feedback ticket to Mundus

```bash
mundus-cli feedback submit [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--category` | `-k` | `bug` | Feedback category (bug, issue, suggestion, ui_ux, other) |
| `--contact` | - | "" | Optional @handle or contact note |
| `--description` | `-d` | "" | Detailed description of the bug, issue, or suggestion |
| `--expected` | - | "" | Expected behavior (optional) |
| `--include-diagnostics` | - | `false` | Attach redacted addon counts and recent Lua error summary |
| `--no-system-info` | - | `false` | Omit local operating system and CPU architecture |
| `--no-version-info` | - | `false` | Omit Mundus version and submission timestamps |
| `--open-url` | - | `false` | Print a pre-filled GitLab New Issue URL instead of submitting directly |
| `--steps` | - | "" | Steps to reproduce (optional) |
| `--title` | `-t` | "" | Short summary title for the feedback ticket |

## `mundus-cli import-link`

Import addon(s) from a share link or mundus:// URI

```bash
mundus-cli import-link <url_or_uri> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--yes` | `-y` | `false` | Automatically confirm installation without prompting |

## `mundus-cli install`

Install an addon by ID or URL

```bash
mundus-cli install [id_or_url]
```

## `mundus-cli list`

List all installed addons (optional query or --filter flag)

```bash
mundus-cli list [query] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--filter` | `-f` | "" | Filter installed addons by query or tags (e.g. 'is:lib', 'author:foo', 'tag:essential') |
| `--tag` | - | `[]` | Filter installed addons matching tag (repeatable, AND filter) |
| `--untagged` | - | `false` | Only show installed addons without user-assigned tags |

## `mundus-cli mcp`

Model Context Protocol (MCP) server and AI agent integration

Expose Mundus ESO addon inventory, Lua error logs, load impact metrics, hook collisions,
profiles, and backups to AI agents (Claude, Gemini, ChatGPT, Cursor, VS Code) over MCP.

By default, the MCP server runs in read-only mode over stdio with zero open network ports.

```bash
mundus-cli mcp
```

## `mundus-cli mcp config`

Generate ready-to-paste MCP client configuration JSON

```bash
mundus-cli mcp config [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--allow-writes` | - | `false` | Include --allow-writes in generated stdio args |
| `--client` | - | `claude` | Target MCP client ('claude', 'gemini', or 'http') |
| `--listen` | - | "" | Override host:port endpoint for --client http |

## `mundus-cli mcp serve`

Start the Mundus MCP server (stdio or local loopback HTTP)

Start a Model Context Protocol (MCP) JSON-RPC 2.0 server backed by Mundus.

Use --transport stdio (default) for Claude Desktop, Claude Code, Gemini CLI, and Cursor.
Use --transport http for opt-in localhost-only Streamable HTTP with Bearer authentication.

```bash
mundus-cli mcp serve [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--allow-writes` | - | `false` | Enable opt-in write tools (enable/disable/install/update/backup/apply profile) |
| `--auth-token` | - | "" | Bearer token for --transport http (defaults to config token or generates an ephemeral token) |
| `--listen` | - | `127.0.0.1:48321` | Loopback bind address when --transport http is used |
| `--transport` | - | `stdio` | MCP transport mode ('stdio' or 'http') |

## `mundus-cli mcp tools`

List MCP tools exposed by Mundus

```bash
mundus-cli mcp tools [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--allow-writes` | - | `false` | Include opt-in write tools in the listing |

## `mundus-cli profiles`

Manage addon profiles and character links

**Aliases:** `profile`

```bash
mundus-cli profiles
```

## `mundus-cli profiles addon-rules`

Inspect or configure addon tag rules for dynamic enable/disable within a profile

```bash
mundus-cli profiles addon-rules <profile-id-or-name> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--clear` | - | `false` | Clear all addon tag rules on the profile |
| `--disable-tag` | - | `[]` | Comma-separated addon tags to disable (repeatable rule) |
| `--enable-tag` | - | `[]` | Comma-separated addon tags to enable (repeatable rule) |
| `--match` | - | `all` | Rule tag match mode: all or any |
| `--sync` | - | `false` | Sync updated rules to all linked characters immediately |

## `mundus-cli profiles apply`

Apply a saved profile to AddOnSettings.txt

```bash
mundus-cli profiles apply [id] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--sync-characters` | - | `true` | Sync to individual character sections if applying globally/account |
| `--target` | `-t` | `all` | Target scope to apply to |

## `mundus-cli profiles create-sub`

Create a sub-profile inheriting from a parent base profile

```bash
mundus-cli profiles create-sub [parent-id] [name]
```

## `mundus-cli profiles delete`

Delete a saved profile

```bash
mundus-cli profiles delete [id]
```

## `mundus-cli profiles duplicate`

Duplicate an existing profile

```bash
mundus-cli profiles duplicate [id] [new-name]
```

## `mundus-cli profiles hide-scope`

Hide or disable an inactive character or account scope from dropdowns and profile counts

```bash
mundus-cli profiles hide-scope [scope-key]
```

## `mundus-cli profiles link`

Link a character to a profile

```bash
mundus-cli profiles link [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--character` | - | "" | Character key (e.g. 'char:NA Megaserver-Karaline') |
| `--profile` | `-p` | "" | Profile ID |

## `mundus-cli profiles link-tags`

Configure character tag rules for automatic profile linking

```bash
mundus-cli profiles link-tags <profile-id-or-name> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--apply` | - | `false` | Apply the profile to matched auto-linked characters immediately |
| `--clear` | - | `false` | Clear auto-link character tags on the profile |
| `--match` | - | `all` | Tag match mode: all or any |
| `--tag` | - | `[]` | Character tag required for auto-linking (repeatable) |

## `mundus-cli profiles links`

List all character-to-profile links

```bash
mundus-cli profiles links
```

## `mundus-cli profiles list`

List all saved addon profiles

```bash
mundus-cli profiles list
```

## `mundus-cli profiles rename`

Rename an existing profile

```bash
mundus-cli profiles rename [id] [new-name]
```

## `mundus-cli profiles reset-override`

Reset an addon override in a sub-profile, restoring inheritance from parent

```bash
mundus-cli profiles reset-override [id] [addon-dir]
```

## `mundus-cli profiles save`

Save current addon settings as a profile

```bash
mundus-cli profiles save [name] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--scope` | `-s` | `all` | Scope or profile to capture (all, default, char/account key, or profile:<id>) |

## `mundus-cli profiles scopes`

List discovered ESO account and character scopes with their active/hidden status

```bash
mundus-cli profiles scopes [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--active-only` | - | `false` | Only show active (non-hidden) scopes |

## `mundus-cli profiles unhide-scope`

Restore a previously hidden character or account scope to active status

```bash
mundus-cli profiles unhide-scope [scope-key]
```

## `mundus-cli profiles unlink`

Unlink a character from its profile

```bash
mundus-cli profiles unlink [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--character` | - | "" | Character key (e.g. 'char:NA Megaserver-Karaline') |

## `mundus-cli protocol`

Manage OS custom URL protocol registration for mundus://

Manage OS registration for the custom URL protocol scheme mundus:// which is used to install addons directly from the web UI.

```bash
mundus-cli protocol
```

## `mundus-cli protocol register`

Register the custom URL protocol handler in the OS

```bash
mundus-cli protocol register [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--exec-path` | - | "" | Override the executable path to register (defaults to current executable) |

## `mundus-cli protocol unregister`

Unregister the custom URL protocol handler from the OS

```bash
mundus-cli protocol unregister
```

## `mundus-cli search`

Search for an addon

```bash
mundus-cli search [query]
```

## `mundus-cli share`

Generate share link for an addon or all installed addons

```bash
mundus-cli share [id_or_url] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--all` | `-a` | `false` | Share all installed addons |
| `--raw` | `-r` | `false` | Output raw mundus:// URI instead of web link |

## `mundus-cli social`

Manage social profile, friendships, blocks, and shared addons

Manage your Mundus social profile, discover users, send and receive addon shares, and manage your friends list and blocked users.

```bash
mundus-cli social
```

## `mundus-cli social block`

Block a user

```bash
mundus-cli social block [user_id]
```

## `mundus-cli social blocks`

List all blocked users

```bash
mundus-cli social blocks
```

## `mundus-cli social friends`

List friends and friend requests

```bash
mundus-cli social friends
```

## `mundus-cli social friends accept`

Accept an incoming friend request

```bash
mundus-cli social friends accept [requester_id]
```

## `mundus-cli social friends decline`

Decline an incoming friend request

```bash
mundus-cli social friends decline [requester_id]
```

## `mundus-cli social friends remove`

Remove a user from your friends list

```bash
mundus-cli social friends remove [friend_id]
```

## `mundus-cli social friends request`

Send a friend request to a user

```bash
mundus-cli social friends request [user_id_or_handle]
```

## `mundus-cli social inbox`

View shared addons and notifications

```bash
mundus-cli social inbox
```

## `mundus-cli social inbox delete`

Delete a notification from your inbox

```bash
mundus-cli social inbox delete [notification_id]
```

## `mundus-cli social key`

Export or import your portable social recovery key

```bash
mundus-cli social key
```

## `mundus-cli social key export`

Export your portable recovery key

```bash
mundus-cli social key export
```

## `mundus-cli social key import`

Import a portable recovery key or token

```bash
mundus-cli social key import <recovery-key>
```

## `mundus-cli social key rotate`

Rotate your master social recovery key and revoke old device sessions

```bash
mundus-cli social key rotate
```

## `mundus-cli social logout`

Sign out of your social handle on this device

```bash
mundus-cli social logout
```

## `mundus-cli social privacy`

Manage social profile privacy

```bash
mundus-cli social privacy
```

## `mundus-cli social privacy set`

Set profile discoverability and incoming share permissions

```bash
mundus-cli social privacy set [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--discoverability` | - | "" | Who can find your profile (public, friends_only, private) |
| `--sharing` | - | "" | Who can send you shares (public, friends_only, private) |

## `mundus-cli social profile`

View your current social profile

```bash
mundus-cli social profile
```

## `mundus-cli social recover`

Request or verify an account recovery code

```bash
mundus-cli social recover
```

## `mundus-cli social recover request`

Request a 6-digit email recovery code

```bash
mundus-cli social recover request <handle-or-email>
```

## `mundus-cli social recover verify`

Verify a 6-digit code and recover your account

```bash
mundus-cli social recover verify <handle-or-email> <code>
```

## `mundus-cli social register`

Register a new social @handle

```bash
mundus-cli social register [handle] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--discoverability` | - | "" | Who can find your profile (public, friends_only, private) |
| `--display-name` | - | "" | Display name |
| `--email` | - | "" | Optional discovery email |
| `--name` | - | "" | Display name (alias) |
| `--privacy` | - | `public` | Privacy mode (public, friends_only, private) |
| `--sharing` | - | "" | Who can send you shares (public, friends_only, private) |

## `mundus-cli social search`

Search users by handle, email, or user ID

```bash
mundus-cli social search [query]
```

## `mundus-cli social share`

Share one or more addons with another user

```bash
mundus-cli social share [user_id_or_handle] [addon_id...] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--message` | `-m` | "" | Optional message attached to share |

## `mundus-cli social unblock`

Unblock a user

```bash
mundus-cli social unblock [user_id]
```

## `mundus-cli social verify-email`

Request or confirm an email verification code

```bash
mundus-cli social verify-email
```

## `mundus-cli social verify-email confirm`

Confirm email verification with 6-digit code

```bash
mundus-cli social verify-email confirm <code>
```

## `mundus-cli social verify-email request`

Request a 6-digit email verification code

```bash
mundus-cli social verify-email request
```

## `mundus-cli social verify-email resend`

Resend verification email to the user's registered discovery email address

```bash
mundus-cli social verify-email resend
```

## `mundus-cli sync`

Synchronize ESO settings, addons, profiles, and SavedVariables across machines

```bash
mundus-cli sync
```

## `mundus-cli sync delete`

Delete a version history backup

```bash
mundus-cli sync delete [filename] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--destinations` | - | `[]` | Delete only from the specified destination IDs (defaults to all) |

## `mundus-cli sync destinations`

Configure and manage multiple remote cloud storage destinations (Google Drive, OneDrive, Dropbox, S3, Azure)

```bash
mundus-cli sync destinations
```

## `mundus-cli sync destinations add`

Add or update a cloud storage destination

```bash
mundus-cli sync destinations add [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--azure-account` | - | "" | Azure Storage Account name |
| `--azure-account-key` | - | "" | Azure Storage account key |
| `--azure-auth-mode` | - | `connection_string` | Azure auth mode (connection_string, account_key, sas_token) |
| `--azure-connection-string` | - | "" | Azure Storage connection string |
| `--azure-container` | - | `mundus-backups` | Azure Blob container name |
| `--azure-endpoint` | - | "" | Optional custom Azure Blob endpoint (e.g. Azurite) |
| `--azure-sas-token` | - | "" | Azure Storage SAS token |
| `--client-id` | - | "" | Optional standalone OAuth Client ID / Dropbox App Key |
| `--enabled` | - | `true` | Enable this destination |
| `--id` | - | "" | Optional custom destination ID |
| `--name` | - | "" | Display name for this destination |
| `--prefix` | - | `MundusBackups` | Remote folder / key prefix |
| `--provider` | - | "" | Cloud provider (gdrive, onedrive, dropbox, s3, azure) |
| `--s3-access-key` | - | "" | S3 access key ID |
| `--s3-bucket` | - | "" | S3 bucket name |
| `--s3-endpoint` | - | "" | S3-compatible endpoint URL |
| `--s3-region` | - | `us-east-1` | S3 region |
| `--s3-secret-key` | - | "" | S3 secret access key |
| `--sync` | - | `true` | Include this destination in automatic Cloud Sync |
| `--use-account` | - | `true` | Use linked Mundus Account OAuth token (gdrive/onedrive) |

## `mundus-cli sync destinations auth`

Authenticate an OAuth cloud destination (Google Drive, OneDrive, or Dropbox)

```bash
mundus-cli sync destinations auth [id]
```

## `mundus-cli sync destinations disable`

Disable a cloud destination

```bash
mundus-cli sync destinations disable [id] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--sync` | - | `false` | Update automatic sync flag |

## `mundus-cli sync destinations disconnect`

Clear stored OAuth credentials for a cloud destination

```bash
mundus-cli sync destinations disconnect [id]
```

## `mundus-cli sync destinations enable`

Enable a cloud destination

```bash
mundus-cli sync destinations enable [id] [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--sync` | - | `true` | Also enable automatic sync for this destination |

## `mundus-cli sync destinations list`

List all configured cloud destinations

```bash
mundus-cli sync destinations list
```

## `mundus-cli sync destinations remove`

Remove a configured cloud destination

```bash
mundus-cli sync destinations remove [id]
```

## `mundus-cli sync destinations test`

Test connectivity and credentials for a cloud destination

```bash
mundus-cli sync destinations test [id]
```

## `mundus-cli sync encrypt`

Manage zero-knowledge client-side encryption for Cloud Sync

```bash
mundus-cli sync encrypt
```

## `mundus-cli sync encrypt disable`

Disable client-side encryption for future sync revisions

```bash
mundus-cli sync encrypt disable
```

## `mundus-cli sync encrypt enable`

Enable AES-256-GCM encryption for future sync revisions

```bash
mundus-cli sync encrypt enable [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--passphrase` | - | "" | Sync encryption passphrase |

## `mundus-cli sync encrypt unlock`

Unlock encrypted sync archives on this machine

```bash
mundus-cli sync encrypt unlock [passphrase-or-recovery-key]
```

## `mundus-cli sync history`

List rolling version history backups

```bash
mundus-cli sync history
```

## `mundus-cli sync now`

Run cloud synchronization now

```bash
mundus-cli sync now [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--destination` | - | "" | Sync only a specific cloud destination ID |
| `--pull` | - | `false` | Force pull cloud state on conflict |
| `--push` | - | `false` | Force push local state on conflict |

## `mundus-cli sync restore`

Roll back to a specific version history backup

```bash
mundus-cli sync restore [filename]
```

## `mundus-cli sync status`

Check current multi-machine cloud sync status

```bash
mundus-cli sync status
```

## `mundus-cli sync toggles`

View or configure which data categories are included in Cloud Sync

```bash
mundus-cli sync toggles [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--addons` | - | `true` | Include Installed Addons manifest |
| `--identity` | - | `false` | Include Mundus Social identity token |
| `--preferences` | - | `true` | Include Preferences, Watchlist & Followed Authors |
| `--profiles` | - | `true` | Include Loadout Profiles & character assignments |
| `--saved-vars` | - | `true` | Include SavedVariables (.lua) |

## `mundus-cli tag`

Add, remove, set, or clear user-assigned tags on an installed addon

```bash
mundus-cli tag <addon_or_folder> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--add` | - | `[]` | Tag to add to the addon (repeatable) |
| `--clear` | - | `false` | Clear all user-assigned tags on the addon |
| `--remove` | - | `[]` | Tag to remove from the addon (repeatable) |
| `--set` | - | "" | Replace user tags with a comma-separated list |
| `--sync-profiles` | - | `false` | Sync profiles whose addon tag rules match this addon |

## `mundus-cli unlink`

Unlink a managed addon back to unmanaged status

Removes the mundus.json metadata link from an installed addon directory, restoring it to an unmanaged local addon.

```bash
mundus-cli unlink <addon_or_folder>
```

## `mundus-cli update`

Check for updates and install them

```bash
mundus-cli update [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--concurrency` | `-C` | `3` | Number of concurrent addon installations |
| `--dry-run` | `-d` | `false` | List addons needing an update without installing them |
| `--force` | `-f` | `false` | Force metadata recache |
| `--progress-bar` | `-p` | `true` | Show progress bar during updates |

## `mundus-cli vendors`

Track Elder Scrolls Online weekly vendor reset schedules and rotating stock

Track weekly rotating vendor inventories and reset schedules for:
  • Adhazabi Aba-daro (The Golden Vendor in Cyrodiil)
  • Dalvin Lindres (The Golden's Assistant in Cyrodiil)
  • Zanil Theran (Luxury Furnisher in Coldharbour / Craglorn)
  • Filer Ool (Infinite Archive in Apocrypha)
  • Tel Var Equipment Merchant (Imperial City Sewers)
  • Chronicler Firandil (Script Merchant in The Scholarium)

All network requests are governed by Mundus Privacy Controls (weekly_vendors).

**Aliases:** `vendor`, `reset`, `resets`

```bash
mundus-cli vendors
```

## `mundus-cli vendors export-advisor`

Export weekly vendor rotations to the Mundus Advisor addon

Write the latest weekly vendor rotations to Mundus Advisor's local
Data/WeeklyResetOverride.lua file inside the ESO AddOns folder.

```bash
mundus-cli vendors export-advisor [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--path` | - | "" | Override ESO AddOns directory path |
| `--refresh` | - | `false` | Force a fresh fetch before exporting |

## `mundus-cli vendors history`

View historical inventory rotations for a vendor

```bash
mundus-cli vendors history <vendor-id> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--page` | `-p` | `1` | Page number |

## `mundus-cli vendors list`

List current items for rotating weekly vendors

```bash
mundus-cli vendors list [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--currency` | `-C` | "" | Filter by currency (gold, alliance_points, tel_var, archival_fortunes) |
| `--query` | `-q` | "" | Search item name or set name |
| `--refresh` | `-r` | `false` | Bypass local cache and query remote vendor endpoint |
| `--unowned-only` | `-u` | `false` | Filter to unowned items only |
| `--vendor` | `-V` | "" | Filter by vendor ID (golden_vendor, golden_assistant, luxury_furnisher, filer_ool, tel_var_merchant, script_vendor) |

## `mundus-cli vendors own`

Mark an item or set as manually owned

```bash
mundus-cli vendors own <item-name>
```

## `mundus-cli vendors status`

Show vendor active state and reset countdowns (works offline)

```bash
mundus-cli vendors status
```

## `mundus-cli vendors unown`

Remove an item from manually marked owned list

```bash
mundus-cli vendors unown <item-name>
```

## `mundus-cli vendors watch`

Manage items on your weekly vendor watchlist

```bash
mundus-cli vendors watch
```

## `mundus-cli vendors watch add`

Add an item name or set pattern to the watchlist

```bash
mundus-cli vendors watch add <pattern> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--vendor` | `-V` | "" | Limit watchlist alert to specific vendor ID |

## `mundus-cli vendors watch list`

List all items on your weekly vendor watchlist

```bash
mundus-cli vendors watch list
```

## `mundus-cli vendors watch remove`

Remove an item from the watchlist

```bash
mundus-cli vendors watch remove <id-or-pattern>
```

## `mundus-cli vendors`

Track Elder Scrolls Online weekly vendor reset schedules and rotating stock

Track weekly rotating vendor inventories and reset schedules for:
  • Adhazabi Aba-daro (The Golden Vendor in Cyrodiil)
  • Dalvin Lindres (The Golden's Assistant in Cyrodiil)
  • Zanil Theran (Luxury Furnisher in Coldharbour / Craglorn)
  • Filer Ool (Infinite Archive in Apocrypha)
  • Tel Var Equipment Merchant (Imperial City Sewers)
  • Chronicler Firandil (Script Merchant in The Scholarium)

All network requests are governed by Mundus Privacy Controls (weekly_vendors).

**Aliases:** `vendor`, `reset`, `resets`

```bash
mundus-cli vendors
```

## `mundus-cli vendors export-advisor`

Export weekly vendor rotations to the Mundus Advisor addon

Write the latest weekly vendor rotations to Mundus Advisor's local
Data/WeeklyResetOverride.lua file inside the ESO AddOns folder.

```bash
mundus-cli vendors export-advisor [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--path` | - | "" | Override ESO AddOns directory path |
| `--refresh` | - | `false` | Force a fresh fetch before exporting |

## `mundus-cli vendors history`

View historical inventory rotations for a vendor

```bash
mundus-cli vendors history <vendor-id> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--page` | `-p` | `1` | Page number |

## `mundus-cli vendors list`

List current items for rotating weekly vendors

```bash
mundus-cli vendors list [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--currency` | `-C` | "" | Filter by currency (gold, alliance_points, tel_var, archival_fortunes) |
| `--query` | `-q` | "" | Search item name or set name |
| `--refresh` | `-r` | `false` | Bypass local cache and query remote vendor endpoint |
| `--unowned-only` | `-u` | `false` | Filter to unowned items only |
| `--vendor` | `-V` | "" | Filter by vendor ID (golden_vendor, golden_assistant, luxury_furnisher, filer_ool, tel_var_merchant, script_vendor) |

## `mundus-cli vendors own`

Mark an item or set as manually owned

```bash
mundus-cli vendors own <item-name>
```

## `mundus-cli vendors status`

Show vendor active state and reset countdowns (works offline)

```bash
mundus-cli vendors status
```

## `mundus-cli vendors unown`

Remove an item from manually marked owned list

```bash
mundus-cli vendors unown <item-name>
```

## `mundus-cli vendors watch`

Manage items on your weekly vendor watchlist

```bash
mundus-cli vendors watch
```

## `mundus-cli vendors watch add`

Add an item name or set pattern to the watchlist

```bash
mundus-cli vendors watch add <pattern> [flags]
```

### Flags

| Flag | Short | Default | Description |
| :--- | :--- | :--- | :--- |
| `--vendor` | `-V` | "" | Limit watchlist alert to specific vendor ID |

## `mundus-cli vendors watch list`

List all items on your weekly vendor watchlist

```bash
mundus-cli vendors watch list
```

## `mundus-cli vendors watch remove`

Remove an item from the watchlist

```bash
mundus-cli vendors watch remove <id-or-pattern>
```

