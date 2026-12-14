# mundus-cli

## 0.86.2

### Patch Changes

### Improvements

- **GitHub Releases & Auto-Updater**: Migrated Mundus releases, fallback update checks, and release links to GitHub (`github.com/bherville/mundus`). [Help: getting-started]
- **In-App Feedback**: Updated in-app and CLI feedback ticket submission and pre-filled issue links to create tickets on GitHub Issues. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.86.1

## 0.86.0

### Minor Changes

### Features

- **Native Apple Silicon (macOS) Support**: Added native Apple Silicon (`darwin/arm64`) desktop and CLI builds, macOS Elder Scrolls Online `AddOns` folder auto-detection (including iCloud Drive Documents), macOS release update handling, and automated macOS `.dmg` and `.zip` release publishing via GitHub Actions. [Help: getting-started#auto-detect]

## 0.85.1

## 0.85.0

## 0.84.1

## 0.84.0

## 0.83.1

### Patch Changes

### Fixes

- **False-Positive Lua Error Filtering**: Automatically filter out `LibDebugLogger`'s harmless `TimeSync.lua` (`Time Sync`) startup calibration error from Error Logs, Diagnostics exports, and CLI reports so only genuine addon issues are shown. [Help: troubleshooting-and-performance#error-logs]

## 0.83.0

### Minor Changes

### Features

- **AI Summary Addon Export**: Added an AI-friendly Markdown export option alongside JSON and CSV in **My Addons** (`Share Addon List -> Export`), allowing you to copy a compact summary directly to your clipboard or save it as a `.md` file without hitting AI context length limits while keeping full JSON exports intact. [Help: managing-addons#export-and-import]
- **CLI Addon Export Parity**: Added the `mundus-cli export` command supporting `--format json`, `--format csv`, and `--format markdown` (plus optional `--file` output or stdout piping).

### Documentation & Help

- **Managing Addons Guide & CLI Reference**: Documented the AI Summary (Markdown) export workflow and the new `mundus-cli export` command and flags in the in-app Help Center.

## 0.82.0

### Minor Changes

### Features

- **Unified Cloud Storage Onboarding & Privacy Setup**: First-run setup and upgrade privacy review now share the unified Cloud Destinations experience, letting you configure Google Drive, Microsoft OneDrive, Dropbox, S3 Compatible, and Azure Storage destinations with the same cards, status indicators, and connection testing as Settings. [Help: backups-and-cloud#cloud-destinations]

### Improvements

- **Consistent Cloud Provider Architecture**: Standardized all five remote cloud storage providers across the desktop app and CLI under a single driver interface and declarative provider registry so connection, authentication, and disconnection behave uniformly everywhere.
- **Documentation & CLI Reference Updates**: Updated Help Center guides and CLI documentation to remove retired single-provider commands in favor of `mundus-cli backup destinations`. [Help: cli-reference]

## 0.81.0

## 0.80.0

## 0.79.1

## 0.79.0

## 0.78.1

### Patch Changes

### Fixes

- **Display Timezone & Clock Format Sync**: Fixed a JSON decoding error that prevented Mundus Desktop and the CLI from loading or saving your synced Display Timezone and Clock Format preferences in Account & Sync settings. [Help: mundus-account#synced-preferences]

## 0.78.0

### Minor Changes

### Features

- **Active Mount & Non-Combat Pet on Character Profile**: Character scans now capture each character's currently active Mount and Non-Combat Pet (without scanning full mount or pet collections) and display them with their in-game reference icons right beneath the Race, Class, and Alliance summary in the Character Profile header. [Help: characters#active-mount-non-combat-pet]
- **Per-Character Visibility Toggle**: Added an inline Hide/Show toggle so you can choose per character whether to display or collapse the Active Mount & Non-Combat Pet strip.
- **CLI Mount & Pet Inspection**: `mundus-cli characters show` now reports each character's active Mount and Non-Combat Pet, and `mundus-cli characters list --show-mount-pet` adds them as optional table columns alongside JSON and YAML output.

## 0.77.1

## 0.77.0

### Minor Changes

### Improvements

- **Unified Backup Creation Workflow**: Consolidated all manual backup triggers across Cloud Sync & Version History and the Dashboard Data Protection card into a single **Create Backup** confirmation modal, removing the redundant **Create Local Checkpoint** button. [Help: backups-and-cloud#creating-backups]
- **Multi-Remote Destination Selection**: The **Create Backup** modal always prompts to confirm and lets you select which configured cloud destinations should also receive the backup alongside Local Storage, with clear notices when Cloud Sync is paused in Privacy Settings or the encryption vault is locked.
- **Consistent Backup Terminology & Location Badges**: Standardized terminology from mixed "Checkpoint" and "Snapshot" labels to **Backup** across the Desktop UI, CLI, and Help Center, and updated the Version History **Location** column to clearly indicate **Local**, **Cloud**, or **Local & Cloud**.

## 0.76.0

### Minor Changes

### Features

- **Multi-Destination Cloud Sync & Backups**: Link and configure multiple remote cloud storage destinations simultaneously (such as Google Drive, Microsoft OneDrive, Dropbox, S3-compatible buckets, and Azure Storage Accounts), each with independent enable and auto-sync controls. [Help: backups-and-cloud#cloud-destinations]
- **Microsoft Sign-In & OneDrive Integration**: Sign in with Microsoft or link a Microsoft account in Mundus Account (Desktop, Web, and CLI) to unlock Microsoft OneDrive cloud backups with automatic token refresh, or authenticate OneDrive standalone via OAuth2 PKCE. [Help: mundus-account#linked-providers]
- **Dropbox & Azure Storage Account Support**: Added native Dropbox support (OAuth2 PKCE) and Azure Blob Storage support (Connection String, Account Key, and SAS Token authentication, plus custom/Azurite endpoints), with built-in connection testing and strict Privacy Framework enforcement. [Help: backups-and-cloud#dropbox]
- **Targeted Manual Checkpoints & Snapshot Uploads**: Choose whether to save manual checkpoints to Local Storage, a specific remote destination, or any combination of destinations, push existing snapshots to additional destinations with **Upload to Destination**, and select which destinations to remove snapshots from when deleting. [Help: backups-and-cloud#creating-and-restoring]
- **CLI Multi-Destination Parity**: Added `mundus-cli backup destinations` (`list`, `add`, `remove`, `enable`, `disable`, `auth`, `disconnect`, `test`), `mundus-cli backup upload`, `--destinations` / `--local-only` flags on `backup create`, `--destination` on `sync now`, and `--provider microsoft` on `account login` / `account link`.

### Improvements

- **Multi-Machine Sync Convergence**: Automatic Cloud Sync now fans out pushes to all sync-enabled destinations in a single pass, pulls from the highest available revision, and mirrors lagging remotes automatically without letting one offline destination block healthy ones.
- **Snapshot Destination Visibility**: The Cloud Sync widget and Version History table now display per-destination sync status pills and provider badges for every snapshot.

### Fixes

- **Sync Status & Snapshot Badge Alignment**: Fixed Cloud Sync status and Version History location badge mappings so `ahead`, `behind`, and `synced` states render accurately.

## 0.75.0

### Minor Changes

### Features

- **Unified Character & Addon Tagging**: Assign flexible custom and structured tags (such as roles, activities, crafting, or personal presets) to both your ESO characters and installed addons, with autocomplete presets and quick pill badges across roster cards and the addon library. [Help: characters#roles-environments-and-auto-switch]
- **Automatic Source Metadata Tags**: Installed and catalog addons automatically expose read-only category and library metadata tags (and author-curated Mundus Registry tags), making it effortless to search with `tag:` or filter your library without manual setup. [Help: managing-addons#addon-tags]
- **Tag-Based Profile Auto-Linking**: Configure Addon Profiles to match character tags using All or Any matching rules, preview affected characters inline, and resolve effective links without overriding manual character assignments. [Help: scopes-and-profiles#character-linking]
- **Profile Addon Tag Rules**: Define ordered Enable and Disable addon tag rules on any profile with a live match preview and opt-in character syncing to keep loadouts clean as your library grows. [Help: scopes-and-profiles#addon-tag-rules]

### Improvements

- **Bulk Tag Actions & Search Syntax**: Filter installed addons by user or source tag, toggle entire tagged groups in one click, and search both **My Addons** and **Browse** using `tag:`, `t:`, `-tag:`, `has:tags`, and `tag:none`. [Help: search-syntax#overview]
- **CLI Parity & Backup Sync**: Manage character tags, addon tags, bulk enable/disable by tag, auto-link rules, and profile addon rules from `mundus-cli`, with custom addon and character tags preserved in backups and cloud sync. [Help: cli-reference#overview]

## 0.74.0

### Minor Changes

### Features

- **GitLab-Attributed Feedback**: When you sign in to a Mundus Account and link your GitLab account in **Settings -> Account & Sync**, feedback tickets submitted from Mundus Desktop or `mundus-cli feedback submit` automatically attach your verified `@handle` and GitLab profile attribution (while keeping anonymous submission available when signed out). [Help: troubleshooting-and-performance#submitting-feedback]

### Features

- **Web Account Sign-In & Synced Preferences**: Sign in with Google or GitLab on the Mundus web portal (`apps.bherville.com/mundus/`) and the Weekly Vendors tracker (`apps.bherville.com/mundus/vendors/`) using your Mundus Account.
- **Weekly Vendors Local Timezone**: Added an interactive timezone and `12h` / `24h` clock format selector to the Weekly Vendors page with browser auto-detection, local storage fallback when signed out, and automatic cloud sync when signed in.
- **Desktop & CLI Synced Preferences**: Added **Synced Web Preferences** controls in **Settings -> Account & Sync** and `mundus-cli account prefs get|set` commands so your timezone and clock format stay in sync across Desktop, Web, and CLI. [Help: mundus-account#synced-preferences]

## 0.73.1

## 0.73.0

### Minor Changes

### Features

- **Automatic Multi-Machine Cloud Sync**: Replaces standalone manual backups with **Cloud Sync & Version History**, automatically syncing `SavedVariables`, addon manifests, loadout profiles, and app preferences on launch and after changes while preserving rolling local & cloud snapshots. [Help: backups-and-cloud#cloud-sync]
- **Granular Cloud Sync Toggles**: Choose which data categories are included in your cloud sync archives (**SavedVariables**, **Installed Addons Manifest**, **Loadout Profiles & Character Assignments**, **App Preferences & Vendor Watchlist**, and opt-in **Mundus Social Identity**). [Help: backups-and-cloud#what-to-sync]
- **Zero-Knowledge Client-Side Encryption**: Optionally encrypt sync archives and snapshots locally with AES-256-GCM before uploading using both your **Sync Passphrase** and your **Mundus Recovery Key**. [Help: backups-and-cloud#zero-knowledge-encryption]
- **Unified Account & Sync Settings**: Combined **Mundus Account**, portable `@handle` profile & recovery keys, **Google Drive** / **S3** cloud configuration, sync content toggles, and encryption controls into **Settings -> Account & Sync**. [Help: mundus-account#overview]
- **3-Step First-Run Setup & Existing Machine Restore**: Added a dedicated **Account & Cloud Sync** step to the Setup Wizard so returning players can sign in, unlock their encrypted vault, and restore addons and `SavedVariables` on a new PC immediately.
- **Multi-Device Sessions & Device Sign-Out**: Signing into your `@handle` on another PC no longer signs out existing machines or invalidates your Portable Recovery Key; added per-device sign-out and master key rotation.
- **CLI Cloud Sync Commands**: Added `mundus-cli sync` subcommands (`status`, `now`, `history`, `restore`, `delete`, `toggles`, `encrypt`, `auth-gdrive`, `disconnect-gdrive`) along with `mundus-cli social logout` and `mundus-cli social key rotate`.

### Improvements

- **Automatic Missing-Addon Installation on Restore**: Restoring a cloud sync snapshot or switching machines automatically queues installation for any ESO addons listed in the synced manifest that are missing locally.
- **Out-of-Box Sync Conflict Resolution**: When two offline machines diverge, Mundus highlights the conflict in the sidebar and offers one-click **Pull Cloud Version** (with an automatic safety checkpoint) or **Push Local Version** controls.
- **Cloud Sync Privacy Toggle**: Added a dedicated **Enable Remote Cloud Sync & Backups** transport-level toggle in **Settings -> Privacy & Network** so you can pause remote transfers while keeping local checkpoints working.

### Fixes

- **Google Drive & OAuth Hardening**: Replaced static Google Drive OAuth state with cryptographic per-request state verification, timeout handling, in-place Drive file updates, and clean credential disconnect.
- **Focused First-Run Experience**: Prevented the `@handle` claim popup from automatically appearing immediately after completing the Setup Wizard.

### Documentation & Help

- **Updated Help Center Guides**: Expanded the **Cloud Sync & Version History**, **Mundus Account & Cloud Sync Settings**, **Social Sharing & Safety**, **Getting Started**, and regenerated **Privacy** and **CLI Reference** guides.

## 0.72.1

## 0.72.0

### Minor Changes

### Features

- **Google Drive Cloud Backup Integration**: Signing in with or linking a **Google** account to your Mundus Account now unlocks Google Drive `SavedVariables` cloud backups with seamless background token refresh and one-click linking directly from **Settings -> Backups & Cloud**. [Help: mundus-account#google-drive-integration]
- **Multi-Provider & Legacy Drive Prompts**: Players signed in with **GitLab** (or holding an older standalone Google Drive token) see guided prompts in **Settings -> Mundus Account** and **Settings -> Backups & Cloud** to link Google and migrate cloud backups. [Help: mundus-account#linked-providers]

### Fixes

- **GitLab Account Linking Reliability**: Fixed OAuth token exchange (`invalid_code`) and cross-email account linking issues when connecting a GitLab account to an existing Mundus Account, and surfaced clearer diagnostics when OAuth provider credentials are missing or rejected.

## 0.71.0

### Minor Changes

### Features

- **Mundus Account Sign-In**: Added passwordless Mundus Account authentication powered by Google and read-only GitLab sign-in in **Settings -> Mundus Account**, with full `mundus-cli account` parity including headless `--device` code login. [Help: mundus-account#overview]
- **Multi-Provider Account Linking**: Link Google and GitLab together onto one Mundus Account and manage connected sign-in methods with built-in protection against unlinking your last remaining provider. [Help: mundus-account#linked-providers]
- **Legacy Social Handle Migration**: Existing players with a standalone social `@handle` can link it to their Mundus Account in one click (or via `mundus-cli account link-handle`), preserving their friends list, blocked users, and Social Inbox history. [Help: mundus-account#legacy-handle-migration]
- **Mundus Account Privacy Toggle**: Added an opt-out toggle and endpoint disclosure for Mundus Account authentication in **Settings -> Privacy & Network**.

### Documentation & Help

- **Mundus Account Guide**: Added an in-app Help Center guide covering Google and read-only GitLab sign-in, provider linking, legacy handle migration, and privacy controls, plus updated CLI and privacy reference documentation. [Help: mundus-account]

## 0.70.0

### Minor Changes

### Features

- **AI Agent Integration (MCP)**: Added Model Context Protocol (MCP) support so AI assistants like Claude Desktop, Claude Code, Gemini CLI, ChatGPT, Cursor, and VS Code can inspect your installed ESO addons, Lua runtime error logs, load impact metrics, hook collisions, dependency graph, profiles, and backups. [Help: ai-mcp-integration]
- **CLI MCP Server & Client Setup (`mundus-cli mcp`)**: Added `mundus-cli mcp serve`, `mundus-cli mcp config`, and `mundus-cli mcp tools` supporting zero-port `stdio` JSON-RPC 2.0 by default as well as opt-in localhost-only Streamable HTTP. [Help: cli-reference#mundus-cli-mcp]
- **Desktop AI / MCP Settings & Security Controls**: Added an **AI / MCP Integration** panel in **Settings -> Advanced** with read-only-by-default enforcement, an opt-in local loopback HTTP server toggle, port configuration, Bearer token copy/regeneration, an explicit **Allow AI Write Actions** safety toggle, and one-click configuration snippets for Claude, Gemini CLI, and HTTP clients. [Help: ai-mcp-integration]

## 0.69.0

## 0.68.2

## 0.68.1

### Patch Changes

### Fixes

- **Weekend Vendor Schedule & Timers**: Corrected the arrival and departure schedule for The Golden (Adhazabi Aba-daro), The Golden's Assistant (Dalvin Lindres), and the Luxury Furnisher (Zanil Theran) to **Saturday 00:00 UTC – Monday 12:00 UTC** (Friday evening arrival in North America) so active status indicators and reset countdowns match in-game availability.
- **Vendor Archive Date Display**: Fixed weekend rotation dates shifting backward by one day in Western Hemisphere timezones by formatting rotation windows in UTC.
- **Luxury Furnisher Locations**: Updated Zanil Theran's vendor location details to include both Cicero's Food & General Goods (Hollow City, Coldharbour) and Belkarth Festival Grounds (Craglorn).

### Documentation & Help

- **Weekly Reset Tracker Guide**: Updated the Weekly Reset Tracker schedule table and Luxury Furnisher locations in the in-app Help Center. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.68.0

### Minor Changes

### Features

- **Character Role & Environment Dropdowns**: Added single-select **Role** (`None`, `DPS`, `Healer`, `Tank`) and **Environment** (`None`, `PvE`, `PvP`) dropdowns inside the **Characters** view along with roster card badges and Role/Environment/Unassigned filters so you can organize and filter your characters at a glance. [Help: characters#roles-environments-and-auto-switch]
- **Optional Automatic Profile Switching**: Added an off-by-default **Auto-Switch** configuration dialog in **Characters** to map Role+Environment combinations, Role fallbacks, or Environment fallbacks to saved addon profiles, applying changes strictly to the updated character's scope without touching other characters. [Help: characters#roles-environments-and-auto-switch]
- **Character Tagging & Auto-Switch CLI Parity**: Added `--role` and `--environment` filters and columns to `mundus-cli characters list`, `mundus-cli characters tag`, and `mundus-cli characters auto-switch` (`status`, `enable`, `disable`, `map`, `clear`) commands. [Help: characters#cli]

## 0.67.0

### Minor Changes

### Features

- **Runtime Performance & Stutter Monitoring**: Added the **Runtime Monitor** tab to **Performance & Diagnostics** so you can inspect captured frame spikes (such as loot, chest, or combat stutters), view attributed addon Lua time vs. ESO engine/GC pauses, see triggering ESO events, toggle or inspect culprit addons, and track average/worst frame times and Lua memory trends over time. [Help: troubleshooting-and-performance#runtime-performance-monitoring]
- **CLI & AI Diagnostics Parity**: Added `mundus-cli diagnostics runtime` (`--view summary|spikes|trends`, `--addon`, `--event`, `--min-ms`, `--sort`, `--limit`), added `mundus-cli diagnostics clear --type runtime` (preserving startup load times and profiler settings), and included runtime telemetry in Markdown and JSON exports via `mundus-cli diagnostics export` and Desktop **Export Diagnostics**. [Help: troubleshooting-and-performance#runtime-performance-monitoring]

## 0.66.2

### Patch Changes

### Improvements

- **Automatic Submit-Time Timestamp**: Feedback tickets now capture your local and UTC submission date and time automatically at the moment you submit (or open in GitLab), removing the manual **Refresh Timestamp** button from the Feedback screen. [Help: troubleshooting-and-performance#submitting-feedback]
- **Detailed Hardware & Platform Diagnostics**: When **Include Local Platform & Hardware Info** is enabled, feedback tickets now include your OS version/distribution, CPU model and core count, total system RAM, and display resolution/scaling to help troubleshoot performance and UI issues—with full opt-out support to omit all local details. [Help: troubleshooting-and-performance#submitting-feedback]

### Documentation & Help

- **Feedback Guide Clarification**: Updated the **Submitting Feedback & Bug Tickets** guide to explain automatic submit-time timestamping and the optional hardware specifications included when local platform info is enabled. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.66.1

## 0.66.0

### Minor Changes

### Features

- **In-App Feedback & Bug Reporting**: Added a dedicated **Feedback** screen in the sidebar (with quick links from **About** and **Help**) so players can submit bug reports, troubleshooting issues, feature suggestions, and UI feedback directly from Mundus or via a pre-filled browser ticket. [Help: troubleshooting-and-performance#submitting-feedback]
- **Automatic Version, Date & Time Tagging**: Feedback tickets automatically capture your current Mundus version, submission date and time (local and UTC), and platform details so you never have to look them up or be asked for your version later. [Help: troubleshooting-and-performance#submitting-feedback]
- **Transparent Data Disclosure & Privacy Controls**: Added an explicit **What Information Is Captured & Submitted** panel with per-ticket toggles and **Settings -> Privacy** defaults, allowing you to exclude local platform info, version/timestamp metadata, or optional redacted diagnostics while still submitting feedback. [Help: troubleshooting-and-performance#submitting-feedback]
- **CLI Feedback Commands**: Added `mundus-cli feedback categories`, `mundus-cli feedback preview`, and `mundus-cli feedback submit` (with `--no-system-info`, `--no-version-info`, and `--include-diagnostics` flags) for full terminal parity. [Help: cli-reference]

### Documentation & Help

- **Feedback User Guide**: Added a step-by-step **Submitting Feedback & Bug Tickets** guide in **Help & User Guides** explaining feedback categories, automatic version tagging, privacy opt-out controls, and CLI usage. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.65.3

### Patch Changes

### Fixes

- **Per-Character Companion Ownership**: Fixed companion scanning so each character accurately reports only the companions they personally own (`Owned` vs. `Not Owned`), preventing account-wide collectibles or another character's gear and level from appearing on characters that have not unlocked those companions. [Help: characters#companions]
- **Unscanned Companion Status**: Characters without a companion scan remain clearly labeled as unscanned instead of displaying misleading `0/8` ownership totals. [Help: characters#companions]

### Improvements

- **Unified Companion & Character Gear Quality Colors**: Companion gear slots now share the exact same ESO item quality color palette as your character's Gear Paper-Doll (**Fine / Green**, **Superior / Blue**, **Epic / Purple**, and **Legendary / Gold**), while armor weight (**Light**, **Medium**, **Heavy**) and gear type appear as neutral tags. [Help: characters#companions]

## 0.65.2

### Patch Changes

### Features

- **Companion Levels & Gear Quality on Paper-Doll**: Companion Combat Level (`Level X / 20`, with a `Max` badge at Lv 20) now appears across the Active Companion banner, every companion roster card, and the Companion Gear Paper-Doll header and center card, alongside per-slot item quality badges (`Fine`, `Superior`, `Epic`). [Help: characters#companions]
- **Live SavedVariables Auto-Refresh**: Mundus Desktop now watches `MundusAdvisor.lua` directly and refreshes the Characters view automatically as soon as ESO saves updated character or companion snapshots to disk.

### Improvements

- **Account-Wide Companion Level & Gear Sync**: Improved SavedVariables parsing so companion level-ups and newer gear upgrades (even with the same number of equipped slots) propagate across all unlocked characters on your account, including companions unlocked on the account whose character quest is still pending.

## 0.65.1

### Patch Changes

### Improvements

- **Account-Wide Companion Gear Sync**: Sync scanned companion equipment and level across every character on the same account that has unlocked that companion, while keeping per-character unlock status and rapport accurate. [Help: characters#companions]
- **Addon Update Guidance**: Display a clear prompt on the Companions tab when a character's last scan was recorded by an older version of Mundus Advisor that did not yet include companion data. [Help: characters#companions]

## 0.65.0

### Minor Changes

### Features

- **Hide Inactive Profile Character Scopes**: Hide or disable deleted and retired ESO character scopes directly from **Manage Linked Characters**, the **Scope Selector** dropdown, **Manage Characters & Scopes**, or the CLI (`mundus-cli profiles hide-scope` / `unhide-scope` / `scopes`). [Help: scopes-and-profiles#character-linking]
- **Unassigned Character Scope Management**: Surface legacy or orphaned character entries from `AddOnSettings.txt` that no longer match an account in `ZO_Ingame.lua` so they can be hidden or linked like any other character. [Help: scopes-and-profiles#account-management]

### Fixes

- **Accurate Active Character Counts on Profiles**: Hidden character scopes are now excluded from profile linked-character counts, **Select All** character linking, and account-wide addon syncing so deleted characters no longer inflate your active character count.

## 0.64.0

### Minor Changes

### Features

- **Active Companion on Character Profiles**: Display your character's currently summoned companion directly on their roster card, hero banner, and Overview tab once scanned in-game. [Help: characters#companions]
- **Companion Ownership Roster**: View every Elder Scrolls Online companion for each character with `Has` and `Does Not Have` filters to see which companions are unlocked and which ones are still missing. [Help: characters#companions]
- **Companion Gear Paper-Doll**: Inspect all 12 companion equipment slots in a dedicated paper-doll layout with companion traits listed on every slot, trait count summaries, and color-coding by item type and armor weight (Light, Medium, Heavy, Jewelry, and Weapons/Shields). [Help: characters#companions]
- **CLI Companion Inspection**: Inspect active companions, unlock rosters, and equipped companion gear traits and weights from the terminal with `mundus-cli characters list` and `mundus-cli characters show <character> --section companions|companion-gear`. [Help: characters#cli]

### Documentation & Help

- **Character Showcase Guide**: Added documentation covering active companion tracking, companion unlock rosters, and the companion gear paper-doll color legend.

## 0.63.0

### Minor Changes

### Features

- **Mundus Advisor Inventory Ownership**: Mundus now reads saved scan data from the Mundus Advisor addon (`MundusAdvisor.lua`)—including character bags, banks, craft bag, house storage, collectibles, achievements, and Scribing unlocks—to show **In Bags**, **Collected**, and **Learned** ownership badges on Weekly Vendor items. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]
- **In-Game Weekly Reset Data Sync**: Added automatic export of live Weekly Vendor rotations to `Data/WeeklyResetOverride.lua` for Mundus Advisor's `weekly-reset` module whenever vendor data refreshes, along with a **Mundus Advisor Local Data Sync** toggle in **Settings &rarr; General** and the `mundus-cli vendors export-advisor` command. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]

### Fixes

- **Script Vendor Ownership Detection**: Fixed an issue where Grimoires and Bound Focus, Signature, and Affix Scripts sold by Chronicler Firandil and Filer Ool remained marked as **Unowned** even after characters learned them. Mundus now matches Scribing prefixes, ESO Grimoire unlock achievements, Class Mastery achievements, and Script Mastery achievements accurately, while preventing unrelated achievements or crafting materials from triggering false ownership matches. [Help: dashboard-and-vendors#weekly-reset-tracker]

### Documentation & Help

- **Weekly Vendors & Advisor Guide**: Updated the Dashboard and Weekly Vendors help guide and CLI reference with Mundus Advisor inventory integration and local sync instructions.

## 0.62.4

## 0.62.3

## 0.62.2

## 0.62.1

## 0.62.0

## 0.61.2

### Patch Changes

### Improvements

- **Unvisited Alt Portrait Busts**: Characters on the same account that have not been logged into yet now display their illustrated race/gender bust automatically as soon as Mundus Advisor runs on any character on that account. [Help: characters#portraits]
- **Class Emblem Portrait Option**: Added a secondary **Use Class Emblem** option in the portrait picker (and `mundus-cli characters portrait set-emblem`) to display the non-bust class/alliance icon for any character.

## 0.61.1

## 0.61.0

### Minor Changes

### Features

- **Character Showcase Page**: Added a new **Characters** view (`#/characters`) to browse characters across your ESO accounts, inspect attribute points and combat stats, review an equipped gear paper-doll with active set counts, and view equipped cosmetic collectibles. [Help: characters#overview]
- **Character Portraits & Auto-Capture**: Added layered character portraits combining locally stored manual/auto-captured ESO screenshots with race/gender illustrated busts and class/alliance emblem fallbacks, plus a portrait picker modal and automatic screenshot matching that never overwrites manual portraits. [Help: characters#portraits]
- **Characters Dashboard Widget**: Added a built-in **Characters** widget to the customizable Dashboard showing your roster summary and quick navigation to any character.
- **CLI Character Commands**: Added `mundus-cli characters` subcommands (`list`, `show`, `screenshots`, `portrait set`, `portrait clear`, `portrait capture-status`) for inspecting character data and managing local portraits from the terminal.

### Documentation & Help

- **Character Showcase Guide**: Added a comprehensive Character Showcase help article and updated the Getting Started, Scopes & Profiles, and CLI Reference guides.

## 0.60.1

### Patch Changes

### Fixes

- **Mundus Advisor Detection**: Automatically recognizes **Mundus Advisor** in your ESO AddOns folder even when installed manually without Mundus metadata, so it is included in update checks.
- **Mundus Addon Update Checks**: Uses proper version ordering when comparing installed and available Mundus addon releases, preventing missed updates or false downgrade prompts.
- **Fresh Update Results**: Clicking **Check Updates** now bypasses cached registry responses so newly published Mundus addon releases appear right away.

## 0.60.0

### Minor Changes

### Features

- **Weekly Reset Tracker (The Golden's Assistant)**: Added tracking support for **Dalvin Lindres (The Golden's Assistant)** alongside The Golden in Cyrodiil, including live weekly scraping of overflow PvP jewelry stock, historical rotation appearances, Desktop Dashboard & CLI filtering (`golden_assistant`), and weekend reset countdowns. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.59.2

## 0.59.1

## 0.59.0

### Minor Changes

### Features

- **Owned Item Detection**: Weekly vendor cards now detect whether you already own, have learned, or have collected an item in your Stickerbook by automatically scanning local `SavedVariables` (_Inventory Insight_, _Character Knowledge_, and _Item Set Browser_). [Help: dashboard-and-vendors#filtering--historical-rotations]
- **Manual Ownership Toggles**: One-click manual toggle allows you to mark or unmark any vendor item as owned or unowned directly from its card or within its slide-down drawer.
- **Unowned Only Filter**: Quick filter toggle added to the persistent toolbar across both Current Inventory and Archive tabs to instantly narrow down stock to items you still need.
- **Vendor Debut & New in ESO Badges**: Items making their first appearance in a vendor's rotation history receive a distinctive `★ Vendor Debut` badge, and items introduced in recent game updates receive a `New in ESO` badge.
- **Vendor Appearance History**: The slide-down item drawer now displays total historical appearances and the date the item was last sold by that vendor.
- **CLI Commands & Flags**: Added `--unowned-only` flag to `mundus-cli vendors list` alongside `mundus-cli vendors own <name>` and `mundus-cli vendors unown <name>` subcommands. [Help: cli-reference#vendors]

## 0.58.0

## 0.57.3

## 0.57.2

### Patch Changes

### Improvements

- **Dynamic Weekly Vendor Synchronizer**: Automated rotating vendor inventory discovery across all weekly merchants (Adhazabi Aba-daro / The Golden, Zanil Theran / Luxury Furnisher, and Filer Ool / Infinite Archive). Wares now sync dynamically in real time and automatically accommodate expanded stock of any size (such as Whitestrake's Mayhem with 60+ PvP jewelry sets) without requiring manual item cataloging or hardcoded updates. [Help: dashboard-and-vendors#weekly-reset-tracker]
- **Automated Hourly Rotation Scraper**: Cloudflare Worker now executes hourly background synchronizations and on-demand refresh triggers, automatically archiving past rotation cycles and serving up-to-date item pricing, trait metadata, and icons directly to Desktop and CLI clients. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.57.1

### Patch Changes

### Fixes

- **Weekly Vendor Inventory**: Expanded the Golden Vendor inventory to include the full catalog of legendary Whitestrake's Mayhem Alliance War rings and monster sets.
- **Vendor Feed Routing**: Corrected feed server routes in the Cloudflare Worker to serve live and historical vendor rotations without 404 errors.
- **Offline Reliability**: Added built-in baseline vendor rotations and graceful fallbacks when offline or loading archives.

## 0.57.0

### Minor Changes

### Features

- **Dashboard Command Center**: Introduced a comprehensive Dashboard page providing an at-a-glance overview of your installed addons, pending updates, active ESO environment, and data protection snapshots. [Help: dashboard-and-vendors#dashboard-overview]
- **Widget-Based Dashboard Customization**: Choose which modular cards to display on your dashboard (Addon Inventory, Active Environment, Data Protection, Weekly Reset Tracker, Load Impact, and Task Queue) with flexible card sizing (`1x`, `2x`, `Full`), drag-and-drop or button reordering, and customizable drawer controls. [Help: dashboard-and-vendors#customizing-visible-cards]
- **Unified Onboarding & Spotlight Tours**: Introduced a centralized onboarding framework combining accessible wizard flows (`@headlessui/react`) and interactive spotlight product tours (`driver.js`) styled in Mundus's ESO theme. [Help: dashboard-and-vendors#customizing-visible-cards]
- **Customizable Backups Surface**: Migrated the Backups and Cloud view onto the universal widget grid system, enabling users to resize, reorder, or customize Cloud Sync, Snapshot Policy, and Archive cards, accompanied by an interactive spotlight tour. [Help: backups-and-cloud#customizable-layout]
- **Configurable Starting Page**: Choose your preferred landing page when launching Mundus, including the new Dashboard, My Addons, Browse Catalog, Impact Analysis, Backups, or Profiles. [Help: dashboard-and-vendors#choosing-your-starting-page]
- **First-Run Starting Page Prompt**: When first installing or updating to a version with the new Dashboard, players who have not yet seen the dashboard are greeted with an onboarding prompt to select their desired starting landing page. [Help: dashboard-and-vendors#choosing-your-starting-page]
- **Weekly Reset Tracker**: View rotating weekly inventories, vendor locations, and live-ticking reset countdowns for Cyrodiil's Golden Vendor (Adhazabi Aba-daro), Luxury Furnisher (Zanil Theran), Filer Ool (Infinite Archive), Imperial City Tel Var Merchant, and Chronicler Firandil (Scholarium Script Vendor). [Help: dashboard-and-vendors#weekly-reset-tracker]
- **Vendor Watchlist & System Alerts**: Star desired monster helms, jewelry sets, or scribing scripts to receive desktop notifications and sidebar alerts whenever they appear in a weekly rotation. [Help: dashboard-and-vendors#item-watchlist-and-notifications]
- **Privacy Framework Integration (`weekly_vendors`)**: Full privacy governance for all weekly vendor network requests, featuring transport-level blocking when opted out, upgrade consent prompts, and clean UI gating. [Help: dashboard-and-vendors#privacy-and-opt-out-controls]
- **CLI Parity (`mundus-cli vendors`)**: Added full command line support for `mundus-cli vendors list`, `mundus-cli vendors status`, `mundus-cli vendors history`, and `mundus-cli vendors watch`. [Help: dashboard-and-vendors#cli-usage]

### Improvements

- **Navigation & Sidebar Polish**: Added a dedicated Dashboard link to the main navigation menu with real-time watchlist match indicators.
- **Standalone Go Library (`libs/esovendors`)**: Modularized weekly reset schedules and vendor retrieval logic into a reusable library with zero external dependencies.

### Documentation & Help

- **Dashboard & Weekly Reset Guide**: Added a complete documentation guide in the in-app Help Center covering vendor locations, schedules, watchlist configuration, and CLI commands. [Help: dashboard-and-vendors#overview]

## 0.56.9

## 0.56.8

### Patch Changes

### Features

- **Unlink Addon**: Added a dedicated "Unlink Addon" action to the addon card action menu, Addon Details Modal, and CLI (`mundus-cli unlink <folder-or-id>`). This allows players to cleanly unlink any mistakenly linked addon back to an unmanaged local addon in one click without affecting other addons. [Help: managing-addons#unmanaged-and-conflicts]

### Fixes

- **Duplicate Linked Addon Deduplication**: Added automatic self-healing deduplication when multiple local folders claim the same catalog addon ID. The primary canonical folder retains its managed status while secondary or companion folders automatically have duplicate metadata removed and revert to unmanaged state. [Help: managing-addons#unmanaged-and-conflicts]
- **Archive Directory Validation During Auto-Linking**: `AutoLinkUnmanaged` and `AnalyzeUnmanaged` now verify ESOUI top-level archive directories (`UIDir`), preventing unrelated companion or scanner addons from falsely matching catalog entries whose archives extract different folders.
- **Update Version Equality Check**: Addons whose installed version matches the latest remote version no longer display a false "Update Available" banner or update comparison (`vX → vX`).
- **Minion Import Primary Directory Gating**: Importing addon configurations from Minion now links only the primary folder of multi-folder addons instead of linking all sub-directories to the same addon ID.

## 0.56.7

## 0.56.6

## 0.56.5

## 0.56.4

### Patch Changes

### Features

- **Source Filtering in My Addons**: Added an "All Sources" dropdown filter to the My Addons view, enabling instant filtering between ESOUI, Mundus, and Unmanaged addons.
- **Search Syntax Aliases**: Added `source:` and `src:` tag aliases for `provider:` (e.g. `source:mundus`, `source:esoui`, `source:bherville`) across search queries and autocomplete suggestions. [Help: managing-addons#installed-addons]

### Fixes

- **Mundus Companion Addon Linking**: Resolved an issue where Mundus companion addons (Mundus Inspector, Mundus Profiler, and Mundus Reporter) were mistakenly flagged with folder collisions or listed under unknown creators. Official Mundus companion addons now automatically self-heal their metadata, display creator `Bherville`, and properly link to the Mundus catalog. [Help: managing-addons#unmanaged-and-conflicts]
- **Manifest Metadata Preservation**: Ensured author, version, and description metadata from local ESO addon manifests are always preserved and backfilled when unmanaged conflicts or local links are analyzed.

## 0.56.3

## 0.56.2

## 0.56.1

### Patch Changes

- Separate social profile discoverability from incoming addon sharing permissions and expose both controls in the desktop app and CLI.

## 0.56.0

### Minor Changes

- Remove addon folder names from free-text search to eliminate false positives when searching by display title, and add a dedicated `folder:` (alias `dir:`) search filter tag.

## 0.55.0

### Minor Changes

### Features

- **AI Diagnostics Export**: Added the ability to export full diagnostic telemetry across all tabs (Load Impact, Error Logs, Hook Conflicts, and Environment Context) formatted as structured Markdown (ideal for pasting into AI reasoning agents like Claude, Gemini, or ChatGPT) or JSON.
- **Error Log Date Formatting & Sorting**: Error Logs now display complete localized dates and times (not just times) with relative time badges, and include sorting controls (**Newest First**, **Oldest First**, **Most Frequent**, **Least Frequent**).
- **Diagnostic History Management**: Added one-click **Clear Logs** and **Clear Hooks** buttons to reset historical telemetry from `SavedVariables` for clean testing runs.
- **CLI Diagnostics Parity**: Introduced `mundus-cli diagnostics` with subcommands `load`, `errors`, `hooks`, `export`, and `clear`.

## 0.54.0

### Minor Changes

- Refactor Addon Profiles: fix character linking persistence and case sensitivity, add profile duplication and renaming, introduce sub-profiles with parent-child inheritance and cascading sync, clarify Profile vs Scope terminology, and improve in-situ profile capture and editing indicators.

## 0.53.3

### Patch Changes

- e2e0576: fix(help): fix markdown table pipes, strip html comments, and render keyboard keycaps cleanly

## 0.53.2

## 0.53.1

## 0.53.0

### Minor Changes

- e104802: Add rich, dynamic Help & User Guide framework with automated doc generation, retroactive app coverage, and steering enforcement (#89)

### Patch Changes

- ca7cce1: Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

## 0.51.1

### Patch Changes

- dc3e7da: Fix addon disabling logic to correctly format ESO AddOnSettings.txt and resolve folder names. Add per-account and per-character addon scopes, copy-from scope system, role-based profiles (templates), and persistent character-to-profile linking across Desktop UI and CLI.

## 0.51.0

### Minor Changes

- c1ed458: Unify and refactor tagging and search framework across core, CLI, and desktop with structured query parsing (`search-query-parser`, `google/shlex`), fuzzy ranking (`lithammer/fuzzysearch`, `Fuse.js`), and string similarity metrics (`adrg/strutil`, `fatih/camelcase`).

## 0.50.1

## 0.50.0

### Minor Changes

- b22c036: Automatic email verification dispatch on registration, interactive web verification click endpoint, and email verification resend capability with rate limiting and cooldowns across Desktop and CLI.

## 0.49.0

### Minor Changes

- 3ed0f7b: Implement social account recovery via Resend transactional emails & 6-digit OTP, portable recovery keys (`mundus-key-v1:...`), automatic SavedVariables backup identity embedding, and 365-day handle dormancy reclamation.

## 0.48.1

## 0.48.0

## 0.47.4

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.1

## 0.46.0

### Minor Changes

- 4763b69: Add user blocking controls across desktop/worker and provide full social feature parity in CLI.

## 0.45.1

## 0.45.0

## 0.44.1

## 0.44.0

## 0.43.2

## 0.43.1

## 0.43.0

## 0.42.2

## 0.42.1

## 0.42.0

## 0.41.0

## 0.40.0

## 0.39.2

## 0.39.1

## 0.39.0

### Minor Changes

- e2112d5: feat(share): integrate URL shortener service and shared addon list import modal (#62)

  - **URL Shortener Service Integration**:
    - `libs/core/share`: `BuildAddonWebLink` and `BuildListWebLink` request compact short links (`https://apps.bherville.com/s/:slug`) via the Cloudflare Worker URL shortener service, with automatic graceful fallback to direct URLs when offline or unreachable.
    - `libs/core/buildconfig`: Added shortener endpoints and CDN URL helper methods (`GetShortBaseURL`, `GetShortenEndpoint`).
    - `libs/core/share`: Enhanced `share.Parse` to recognize short links (`/s/:slug` and `/mundus/s/x/:slug`) and resolve their target payloads via the resolution API.
  - **Shared Addon List Import Modal**:
    - Reused `ImportWizardModal` at the root `App.tsx` level so shared addon lists can be previewed, reviewed, and installed regardless of the currently active view or whether any addons are installed yet.
    - Added configurable modal `title`, `subtitle`, and `confirmText` props (e.g., "Shared Addon List", "Install Selected").
    - Integrated `openShareLink` into the Browse view "Direct Install via URL or ID" input and the Installed view actions menu ("Open Shared Link...").
    - Enhanced protocol and argument handling to support `mundus://`, `http://`, and `https://` URIs with quote trimming across CLI invocations and second instance launches.

## 0.38.1

## 0.38.0

### Minor Changes

- 1fad2de: feat(share): add addon sharing and list sharing via web links and mundus:// protocol

  - Created core `share` package supporting single addon and addon list links with validation and compression
  - Added web share URL generator using `https://apps.bherville.com/mundus/s/...`
  - Added Share buttons to addon details modal, card action menu, and installed addons view
  - Integrated deep link handler in desktop app to automatically preview shared addon lists via the import wizard
  - Added CLI commands: `mundus-cli share [<id>|--all] [--raw]` and `mundus-cli import-link <url|uri>`
  - Registered macOS `CFBundleURLTypes` in `Info.plist` and Wails `OnUrlOpen` hook
  - Added Linux package post-install MIME/desktop database update scripts

## 0.37.0

## 0.36.3

## 0.36.2

## 0.36.1

## 0.36.0

## 0.35.0

## 0.34.0

## 0.33.7

## 0.33.6

### Patch Changes

- c6075a4: Added support for custom URL protocol scheme `mundus://` to handle direct addon installations from the web application:
  - Implemented a cross-platform `protocol` package in `core` that registers the `mundus://` protocol handler in the OS (Windows Registry for current user under HKCU; XDG desktop handler and MIME association for Linux).
  - Enabled `SingleInstanceLock` in the Wails desktop backend to handle subsequent scheme invocations by unminimizing/showing the running instance and forwarding deep links via Wails events.
  - Added a `protocol` command group to `mundus-cli` for scriptable manual registration and unregistration.
  - Updated the React desktop frontend to handle both startup launch URIs and runtime `mundus-uri` events, resolving dependencies and initiating addon installations automatically.
  - Upgraded Wails to v2.13.0 across core and desktop backend to align with the latest CLI version.

## 0.33.5

## 0.33.4

## 0.33.3

## 0.33.2

## 0.33.1

## 0.33.0

## 0.32.4

## 0.32.3

## 0.32.2

## 0.32.1

## 0.32.0

## 0.31.2

### Patch Changes

- 000beab: Optimize the CI pipeline structure and local Go test targets to significantly reduce wall-clock execution times.
  - Integrate `gotestsum` directly into `project.json` test targets for `core`, `cli`, and `desktop-backend` to generate JUnit report XMLs in one pass and avoid running test suites twice.
  - Decouple compilation builds (`build-linux` and `build-windows`) from security scanning jobs to enable concurrent execution.
  - Restructure the stages in `.gitlab-ci.yml` so that SAST and secret scanning run in parallel with the test and lint stages.
  - Implement a dynamic base commit fetch mechanism using shallow clones (`GIT_DEPTH: 1` globally) to eliminate full 400MB checkout overheads on every job.
  - Separate the Go compiler cache from the Nx cache to prevent unnecessary cache invalidation.
  - Enable `interruptible` and pipeline auto-cancellation on new commits.

## 0.31.1

## 0.31.0

### Minor Changes

- 10d4f23: Implement a static JSON registry repository on Backblaze B2 to house addons (like mundus-profiler), adding a Node publishing tool, refactoring the Go Mundus provider backend to fetch over HTTP, and supporting cross-provider dependencies.
- 10d4f23: Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

  ### Architectural & CI/CD Changes
  - **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.
  - **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.
  - **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.

## 0.30.5

## 0.30.4

### Patch Changes

- c721e93: Fix Google OAuth
- c721e93: Fully utilize Nx across the monorepo, fix release notes change detection, fix OAuth credentials injection, and resolve CI build/test stability issues

  ## Fixes & Features
  - **Google Drive OAuth Credentials**: Fixed shell quoting and Go flag parser errors by replacing space-separated `-ldflags` inside `GOFLAGS` with a dedicated `MUNDUS_LDFLAGS` environment variable in `tools/build-linux.sh` and `tools/build-windows.sh`. Updated `apps/cli/project.json` and `apps/desktop/project.json` to explicitly pass `-ldflags "$MUNDUS_LDFLAGS"`, ensuring `gdriveClientID` and `gdriveClientSecret` are cleanly injected at build time without Go compiler flag parsing failures.
  - **Release Notes Change Detection**: Release notes no longer incorrectly include Mundus Profiler addon changelog entries when untouched. `extract-release-notes.js` now uses `nx show projects --affected` scoped between the previous release tag and HEAD, ensuring only packages with real file changes contribute notes.

  ## CI & Nx Improvements
  - **Workspace & Target Defaults**: Corrected `workspaceLayout.libsDir` to `"libs"` in `nx.json` and added caching target defaults for `"package"`. Fixed broken scripts in root `package.json` (such as `build:windows`) to cleanly map to multi-project Nx target invocations.
  - **Standardized Tagging Taxonomy**: Implemented a 4-axis tagging taxonomy (`scope:*`, `type:*`, `platform:*`, `language:*`) across all workspace projects (`core`, `cli`, `desktop-backend`, `desktop-frontend`, `mundus-profiler`, `tools`). This enables granular target execution and dependency boundary enforcement.
  - **App Packaging Architecture**: Refactored `tools/build-linux.sh` and `tools/build-windows.sh` into thin orchestrators that invoke new Nx `package` targets on `desktop-backend`. Linux deb/rpm and Windows NSIS installers with SHA256 checksums are now built inside the Nx dependency graph with full caching.
  - **Addon Packaging Pipeline & Dedicated Stage**: Updated `tools/build-addon-zips.go` with `-addon` flag support and added `build` and `package` targets to `mundus-profiler`. Created a dedicated `addons` stage in `.gitlab-ci.yml` running `build-addons` (`pnpm exec nx run-many -t package --projects=tag:type:addon`) before main app builds. Packaged addon `.zip` archives and validated files are passed directly to `build-linux`, `build-windows`, and `release` as GitLab CI artifacts, streamlining release operations and enabling parallelized compilation of future addons.
  - **Nx Dependency Graph & Implicit Dependencies**: Added `"core"` to `implicitDependencies` in `apps/cli/project.json`, `apps/desktop/project.json`, and `apps/mundus-profiler/project.json`. Now when `libs/core` is modified, Nx automatically marks dependent applications as affected for testing and building.
  - **Affected Go Test Reporting**: Updated `after_script` in the CI `test` job to check `nx show projects --affected` and only execute `gotestsum` on affected Go packages. This eliminates redundant repository-wide test runs and prevents fatal Go compiler errors on missing `frontend/dist` when `desktop-backend` is unaffected.
  - **Merge Request SHA Resolution**: Fixed `NX_BASE` resolution in CI by setting `GIT_DEPTH: "0"` in `.setup_linux` and exporting `NX_BASE="${CI_MERGE_REQUEST_DIFF_BASE_SHA:-HEAD~1}"` in `before_script`.
  - **MR Build Optimization**: Replaced hardcoded project greps in `build-frontend`, `build-linux`, and `build-windows` jobs with dynamic tag queries (`--projects=tag:language:ts` and `--projects=tag:language:go`), allowing CI to automatically scale as new projects are added.
  - **CI Caching Optimization**: Separated static dependency stores (`.pnpm-store` and `.go/pkg/mod`) from dynamic build artifacts in `.gitlab-ci.yml`. Added a dedicated branch-keyed cache (`nx-build-cache-$CI_COMMIT_REF_SLUG`) with fallbacks to `main` for `.nx/cache` and `.go/cache`, enabling instantaneous build/test cache hits across CI runners and pipelines using the remote Oracle Cloud bucket adapter.
  - **Incremental Linting Job**: Added a `lint` job to the `test` stage in `.gitlab-ci.yml` invoking `pnpm exec nx affected -t lint`, catching code style and compiler warnings (`go vet`, `eslint`, addon manifest rules) on affected projects before heavy downstream jobs execute.
  - **Binary Scanning**: `binary-scanning` gracefully handles skipped builds on MRs by running lockfile scans only when binaries are not present.

  ## Nx Project Registration & Versioning
  - **Project Registration**: Added `project.json` to `apps/mundus-profiler` and `tools` with lint targets and tags, giving Nx full visibility into all monorepo workspaces. Updated `tools/copy-addons-to-embed.js` and `tools/build-addon-zips.go` to strip `project.json` and `tsconfig.json` (in addition to `package.json`), preventing Nx project graph collisions when addons are copied to `libs/core/provider/mundus/embed_addons/` during CI builds.
  - **Unified Versioning**: `mundus-profiler` is now included in the `fixed` changeset version group alongside all other packages, keeping its version synchronized with the app.

## 0.30.3

### Patch Changes

- 810d0dd: Google Auth Fix

  ## Fixes
  - The application now correctly gets the Google Drive Client ID and Client Secret from environment variables.

  ## Claen Up
  - Removed unneeded local files

## 0.30.2

## 0.30.1

## 0.30.0

## 0.29.2

### Patch Changes

- 8a191c9: Fix the `"invalid ESOUI URL or ID"` error when downloading or updating internal addons with provider-prefixed IDs (like `mundus:profiler`) by centralizing and generalizing the ID extraction logic.

## 0.29.1

## 0.29.0

## 0.28.5

## 0.28.4

## 0.28.3

## 0.28.2

## 0.28.1

## 0.28.0

### Patch Changes

- 230a079: Release Change Log

  ## Changes

  ### Release Notes
  - Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.

## 0.26.6

### Patch Changes

- 0eb480d: Extend unit test coverage across the Go backend (including ESOUI client, addon manager, store candidate scans, profiles, and backup backends) and the React frontend (including UI components, changelog parsing, and state stores) to push total project coverage past 80%. Add detailed comments to document complex business logic in both backend and frontend stores.

## 0.26.4

## 0.26.2

## 0.26.0
