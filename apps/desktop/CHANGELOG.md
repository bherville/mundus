# desktop-backend

## 0.86.2

### Improvements

- **GitHub Releases & Auto-Updater**: Migrated Mundus releases, fallback update checks, and release links to GitHub (`github.com/bherville/mundus`). [Help: getting-started]

- **In-App Feedback**: Updated in-app and CLI feedback ticket submission and pre-filled issue links to create tickets on GitHub Issues. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.86.1

### Improvements

- **In-Place macOS Auto-Updates**: Updating Mundus on macOS now downloads the verified release archive, checks its SHA-256 checksum, replaces `Mundus.app` in place, and relaunches automatically (falling back to a browser download if installed in a read-only location).

## 0.86.0

### Features

- **Native Apple Silicon (macOS) Support**: Added native Apple Silicon (`darwin/arm64`) desktop and CLI builds, macOS Elder Scrolls Online `AddOns` folder auto-detection (including iCloud Drive Documents), macOS release update handling, and automated macOS `.dmg` and `.zip` release publishing via GitHub Actions. [Help: getting-started#auto-detect]

## 0.85.1

### Fixes

- **Golden Vendor Monster Helm Classification**: Fixed an issue where Golden Vendor monster helms with ESO head-slot names such as _Domihaus's Visage_ (as well as cowls, hoods, coifs, caps, crowns, and casques) could be misclassified as Jewelry instead of a Monster Helm. Monster helms and shoulders now consistently display with armor classification, slot metadata, and Bind on Pickup status in Weekly Vendors.

## 0.85.0

### Improvements

- **Interactive Addons Involved in Diagnostics**: Addons listed under **Callers / Addons involved** in **Performance & Diagnostics -> Hook Conflicts** (as well as suspected addons in **Error Logs**, **Runtime Monitor**, and **Required By** lists in **Addon Details**) now display resolved names, enabled/disabled status, versions, and pending update cues, and can be clicked to slide out their **Addon Details** card while safely showing muted badges for uninstalled or unknown callers. [Help: troubleshooting-and-performance#hook-conflicts]

## 0.84.1

### Fixes

- **Always-Visible Active Character Badges**: Removed the per-character Hide/Show toggle from the Character Showcase hero banner so active companions, mounts, and non-combat pets remain consistently visible across both the hero banner and roster cards. [Help: characters#active-mount-non-combat-pet]

## 0.84.0

### Improvements

- **Unified Active Companion, Mount & Pet Badges**: Active companions, mounts, and non-combat pets now share consistent category icons and unified badges in the Character Showcase hero banner (with thumbnails and companion portraits) as well as matching compact badges on roster cards. [Help: characters#active-mount-non-combat-pet]

## 0.83.1

### Fixes

- **False-Positive Lua Error Filtering**: Automatically filter out `LibDebugLogger`'s harmless `TimeSync.lua` (`Time Sync`) startup calibration error from Error Logs, Diagnostics exports, and CLI reports so only genuine addon issues are shown. [Help: troubleshooting-and-performance#error-logs]

## 0.83.0

### Features

- **AI Summary Addon Export**: Added an AI-friendly Markdown export option alongside JSON and CSV in **My Addons** (`Share Addon List -> Export`), allowing you to copy a compact summary directly to your clipboard or save it as a `.md` file without hitting AI context length limits while keeping full JSON exports intact. [Help: managing-addons#export-and-import]

- **CLI Addon Export Parity**: Added the `mundus-cli export` command supporting `--format json`, `--format csv`, and `--format markdown` (plus optional `--file` output or stdout piping).

### Documentation & Help

- **Managing Addons Guide & CLI Reference**: Documented the AI Summary (Markdown) export workflow and the new `mundus-cli export` command and flags in the in-app Help Center.

## 0.82.0

### Features

- **Unified Cloud Storage Onboarding & Privacy Setup**: First-run setup and upgrade privacy review now share the unified Cloud Destinations experience, letting you configure Google Drive, Microsoft OneDrive, Dropbox, S3 Compatible, and Azure Storage destinations with the same cards, status indicators, and connection testing as Settings. [Help: backups-and-cloud#cloud-destinations]

### Improvements

- **Consistent Cloud Provider Architecture**: Standardized all five remote cloud storage providers across the desktop app and CLI under a single driver interface and declarative provider registry so connection, authentication, and disconnection behave uniformly everywhere.

- **Documentation & CLI Reference Updates**: Updated Help Center guides and CLI documentation to remove retired single-provider commands in favor of `mundus-cli backup destinations`. [Help: cli-reference]

## 0.81.0

### Improvements

- **Resizable & Collapsible Sidebar Navigation**: Automatically sizes the left navigation sidebar to fit menu labels without truncation, lets you drag the sidebar border to resize (with double-click to reset to auto-fit) and respond smoothly to window resizing, and adds an icon-only collapsed rail with flyout menus toggled via the header button or `Ctrl+B` / `Cmd+B` and remembered across sessions. [Help: getting-started#sidebar-navigation]

## 0.80.0

### Features

- **Collapsible Settings Navigation & Subpages**: Reorganized Settings into collapsible sections (**General**, **Account & Sync**, and **Advanced**) alongside **Appearance**, **Game Directories**, and **Privacy & Network**, breaking long scrolling pages into focused, directly linkable subpages. [Help: settings-and-configuration]

- **Smart Settings Search**: Searching in Settings now filters across nested sections and automatically expands matching groups without overwriting your saved sidebar layout.

### Fixes

- **Unified Cloud Destination Disconnect Button**: Both Microsoft OneDrive and Google Drive (as well as Dropbox) now consistently display a **Disconnect** button whenever connected, cleanly detaching the cloud storage destination without unlinking your Mundus Account sign-in provider. [Help: backups-and-cloud#cloud-destinations]

## 0.79.1

### Improvements

- **Character Header Tag Cloud**: Character tags now display cleanly as a read-only tag cloud by default, with an **Edit** (or **Add tags**) link to reveal the tag editor when needed.

- **Unified Character Gear View**: Removed the duplicate portrait from the **Gear** tab and replaced it with a central Gear Summary (equipped slot count, active sets, quality mix, armor weights/types, and traits) matching the Companion Gear layout, and removed the redundant **Open full paper-doll** link from the Overview tab. [Help: characters#stats-and-gear]

- **Companion Portraits**: Added bundled portraits for all 8 Elder Scrolls Online companions across the Companion Roster and Companion Gear view, including offline and privacy-restricted modes. [Help: characters#companions]

## 0.79.0

### Improvements

- **Organized Navigation Menu**: Reorganized the desktop sidebar into smooth, collapsible workflow groups (**Dashboard**, **Addons**, **Characters & Profiles**, top-level **Cloud Sync**, **Tools & Maintenance**, and **Help & Info** in the footer) with badge roll-ups on collapsed groups, automatic group expansion for active views, and remembered expand/collapse preferences across sessions. [Help: getting-started#sidebar-navigation]

## 0.78.1

### Fixes

- **Display Timezone & Clock Format Sync**: Fixed a JSON decoding error that prevented Mundus Desktop and the CLI from loading or saving your synced Display Timezone and Clock Format preferences in Account & Sync settings. [Help: mundus-account#synced-preferences]

## 0.78.0

### Features

- **Active Mount & Non-Combat Pet on Character Profile**: Character scans now capture each character's currently active Mount and Non-Combat Pet (without scanning full mount or pet collections) and display them with their in-game reference icons right beneath the Race, Class, and Alliance summary in the Character Profile header. [Help: characters#active-mount-non-combat-pet]

- **Per-Character Visibility Toggle**: Added an inline Hide/Show toggle so you can choose per character whether to display or collapse the Active Mount & Non-Combat Pet strip.

- **CLI Mount & Pet Inspection**: `mundus-cli characters show` now reports each character's active Mount and Non-Combat Pet, and `mundus-cli characters list --show-mount-pet` adds them as optional table columns alongside JSON and YAML output.

## 0.77.1

### Fixes

- **Rich Code Formatting in Release Notes & Help Guides**: Fixed inline commands, flags, and code blocks in **What's New**, **View Full Changelog**, and **Help Center** guides so they render as clean gold-on-charcoal pills and dark code blocks without stray literal backticks, while also cleaning up backticks in Help section links.

## 0.77.0

### Improvements

- **Unified Backup Creation Workflow**: Consolidated all manual backup triggers across Cloud Sync & Version History and the Dashboard Data Protection card into a single **Create Backup** confirmation modal, removing the redundant **Create Local Checkpoint** button. [Help: backups-and-cloud#creating-backups]

- **Multi-Remote Destination Selection**: The **Create Backup** modal always prompts to confirm and lets you select which configured cloud destinations should also receive the backup alongside Local Storage, with clear notices when Cloud Sync is paused in Privacy Settings or the encryption vault is locked.

- **Consistent Backup Terminology & Location Badges**: Standardized terminology from mixed "Checkpoint" and "Snapshot" labels to **Backup** across the Desktop UI, CLI, and Help Center, and updated the Version History **Location** column to clearly indicate **Local**, **Cloud**, or **Local & Cloud**.

## 0.76.0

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

### Features

- **Unified Character & Addon Tagging**: Assign flexible custom and structured tags (such as roles, activities, crafting, or personal presets) to both your ESO characters and installed addons, with autocomplete presets and quick pill badges across roster cards and the addon library. [Help: characters#roles-environments-and-auto-switch]

- **Automatic Source Metadata Tags**: Installed and catalog addons automatically expose read-only category and library metadata tags (and author-curated Mundus Registry tags), making it effortless to search with `tag:` or filter your library without manual setup. [Help: managing-addons#addon-tags]

- **Tag-Based Profile Auto-Linking**: Configure Addon Profiles to match character tags using All or Any matching rules, preview affected characters inline, and resolve effective links without overriding manual character assignments. [Help: scopes-and-profiles#character-linking]

- **Profile Addon Tag Rules**: Define ordered Enable and Disable addon tag rules on any profile with a live match preview and opt-in character syncing to keep loadouts clean as your library grows. [Help: scopes-and-profiles#addon-tag-rules]

### Improvements

- **Bulk Tag Actions & Search Syntax**: Filter installed addons by user or source tag, toggle entire tagged groups in one click, and search both **My Addons** and **Browse** using `tag:`, `t:`, `-tag:`, `has:tags`, and `tag:none`. [Help: search-syntax#overview]

- **CLI Parity & Backup Sync**: Manage character tags, addon tags, bulk enable/disable by tag, auto-link rules, and profile addon rules from `mundus-cli`, with custom addon and character tags preserved in backups and cloud sync. [Help: cli-reference#overview]

## 0.74.0

### Features

- **GitLab-Attributed Feedback**: When you sign in to a Mundus Account and link your GitLab account in **Settings -> Account & Sync**, feedback tickets submitted from Mundus Desktop or `mundus-cli feedback submit` automatically attach your verified `@handle` and GitLab profile attribution (while keeping anonymous submission available when signed out). [Help: troubleshooting-and-performance#submitting-feedback]

- **Web Account Sign-In & Synced Preferences**: Sign in with Google or GitLab on the Mundus web portal (`apps.bherville.com/mundus/`) and the Weekly Vendors tracker (`apps.bherville.com/mundus/vendors/`) using your Mundus Account.

- **Weekly Vendors Local Timezone**: Added an interactive timezone and `12h` / `24h` clock format selector to the Weekly Vendors page with browser auto-detection, local storage fallback when signed out, and automatic cloud sync when signed in.

- **Desktop & CLI Synced Preferences**: Added **Synced Web Preferences** controls in **Settings -> Account & Sync** and `mundus-cli account prefs get|set` commands so your timezone and clock format stay in sync across Desktop, Web, and CLI. [Help: mundus-account#synced-preferences]

## 0.73.1

### Features

- **Downloadable Mundus Recovery Key**: Added a **Download** button alongside **Copy** wherever your Recovery Key is displayed so you can save it directly to a private `mundus-recovery-key.txt` file. [Help: backups-and-cloud#zero-knowledge-encryption]

- **Per-Item Help Guides**: Added `?` guide buttons to every privacy toggle, synced data option, and backup password control across Privacy Review, Setup Wizard, and **Settings -> Account & Sync**.

### Improvements

- **What's New First on Upgrade**: Updating Mundus now shows the **What's New in Mundus** release notes first before presenting new privacy and onboarding prompts.

- **Clearer Backup Lock Wording**: Simplified labels and descriptions for **Password-Protect Cloud Sync Backups** and **Mundus Social Identity** to clearly explain what each option protects.

### Documentation & Help

- **Expanded Privacy & Cloud Sync Guides**: Added dedicated Help Center sections for every network privacy toggle and each synced data category.

## 0.73.0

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

### Improvements

- **Cancel & Retry Account Sign-In or Linking**: Added a Cancel button whenever a browser sign-in or provider-linking flow is in progress in Account Settings, Backups & Cloud, or Social Onboarding so you can abort a stalled browser attempt and immediately retry without waiting for the timeout.

## 0.72.0

### Features

- **Google Drive Cloud Backup Integration**: Signing in with or linking a **Google** account to your Mundus Account now unlocks Google Drive `SavedVariables` cloud backups with seamless background token refresh and one-click linking directly from **Settings -> Backups & Cloud**. [Help: mundus-account#google-drive-integration]

- **Multi-Provider & Legacy Drive Prompts**: Players signed in with **GitLab** (or holding an older standalone Google Drive token) see guided prompts in **Settings -> Mundus Account** and **Settings -> Backups & Cloud** to link Google and migrate cloud backups. [Help: mundus-account#linked-providers]

### Fixes

- **GitLab Account Linking Reliability**: Fixed OAuth token exchange (`invalid_code`) and cross-email account linking issues when connecting a GitLab account to an existing Mundus Account, and surfaced clearer diagnostics when OAuth provider credentials are missing or rejected.

## 0.71.0

### Features

- **Mundus Account Sign-In**: Added passwordless Mundus Account authentication powered by Google and read-only GitLab sign-in in **Settings -> Mundus Account**, with full `mundus-cli account` parity including headless `--device` code login. [Help: mundus-account#overview]

- **Multi-Provider Account Linking**: Link Google and GitLab together onto one Mundus Account and manage connected sign-in methods with built-in protection against unlinking your last remaining provider. [Help: mundus-account#linked-providers]

- **Legacy Social Handle Migration**: Existing players with a standalone social `@handle` can link it to their Mundus Account in one click (or via `mundus-cli account link-handle`), preserving their friends list, blocked users, and Social Inbox history. [Help: mundus-account#legacy-handle-migration]

- **Mundus Account Privacy Toggle**: Added an opt-out toggle and endpoint disclosure for Mundus Account authentication in **Settings -> Privacy & Network**.

### Documentation & Help

- **Mundus Account Guide**: Added an in-app Help Center guide covering Google and read-only GitLab sign-in, provider linking, legacy handle migration, and privacy controls, plus updated CLI and privacy reference documentation. [Help: mundus-account]

## 0.70.0

### Features

- **AI Agent Integration (MCP)**: Added Model Context Protocol (MCP) support so AI assistants like Claude Desktop, Claude Code, Gemini CLI, ChatGPT, Cursor, and VS Code can inspect your installed ESO addons, Lua runtime error logs, load impact metrics, hook collisions, dependency graph, profiles, and backups. [Help: ai-mcp-integration]

- **CLI MCP Server & Client Setup (`mundus-cli mcp`)**: Added `mundus-cli mcp serve`, `mundus-cli mcp config`, and `mundus-cli mcp tools` supporting zero-port `stdio` JSON-RPC 2.0 by default as well as opt-in localhost-only Streamable HTTP. [Help: cli-reference#mundus-cli-mcp]

- **Desktop AI / MCP Settings & Security Controls**: Added an **AI / MCP Integration** panel in **Settings -> Advanced** with read-only-by-default enforcement, an opt-in local loopback HTTP server toggle, port configuration, Bearer token copy/regeneration, an explicit **Allow AI Write Actions** safety toggle, and one-click configuration snippets for Claude, Gemini CLI, and HTTP clients. [Help: ai-mcp-integration]

## 0.69.0

### Features

- **Right-Click Context Menus**: Right-click anywhere in Mundus for standard text editing and clipboard actions (Cut, Copy, Paste, Select All, and Copy Link Address), or right-click addon cards, profiles, backups, queue tasks, and sidebar items for instant contextual actions like Install, Update, Enable/Disable, Reinstall, and Uninstall. [Help: getting-started#context-menus]

## 0.68.2

### Improvements

- **My Addons Export Menu**: Consolidated **Export as JSON** and **Export as CSV** into a new **Export** submenu inside **Share Addon List**, keeping the My Addons action menu cleaner and easier to scan. [Help: managing-addons]

## 0.68.1

### Fixes

- **Weekend Vendor Schedule & Timers**: Corrected the arrival and departure schedule for The Golden (Adhazabi Aba-daro), The Golden's Assistant (Dalvin Lindres), and the Luxury Furnisher (Zanil Theran) to **Saturday 00:00 UTC – Monday 12:00 UTC** (Friday evening arrival in North America) so active status indicators and reset countdowns match in-game availability.

- **Vendor Archive Date Display**: Fixed weekend rotation dates shifting backward by one day in Western Hemisphere timezones by formatting rotation windows in UTC.

- **Luxury Furnisher Locations**: Updated Zanil Theran's vendor location details to include both Cicero's Food & General Goods (Hollow City, Coldharbour) and Belkarth Festival Grounds (Craglorn).

### Documentation & Help

- **Weekly Reset Tracker Guide**: Updated the Weekly Reset Tracker schedule table and Luxury Furnisher locations in the in-app Help Center. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.68.0

### Features

- **Character Role & Environment Dropdowns**: Added single-select **Role** (`None`, `DPS`, `Healer`, `Tank`) and **Environment** (`None`, `PvE`, `PvP`) dropdowns inside the **Characters** view along with roster card badges and Role/Environment/Unassigned filters so you can organize and filter your characters at a glance. [Help: characters#roles-environments-and-auto-switch]

- **Optional Automatic Profile Switching**: Added an off-by-default **Auto-Switch** configuration dialog in **Characters** to map Role+Environment combinations, Role fallbacks, or Environment fallbacks to saved addon profiles, applying changes strictly to the updated character's scope without touching other characters. [Help: characters#roles-environments-and-auto-switch]

- **Character Tagging & Auto-Switch CLI Parity**: Added `--role` and `--environment` filters and columns to `mundus-cli characters list`, `mundus-cli characters tag`, and `mundus-cli characters auto-switch` (`status`, `enable`, `disable`, `map`, `clear`) commands. [Help: characters#cli]

## 0.67.0

### Features

- **Runtime Performance & Stutter Monitoring**: Added the **Runtime Monitor** tab to **Performance & Diagnostics** so you can inspect captured frame spikes (such as loot, chest, or combat stutters), view attributed addon Lua time vs. ESO engine/GC pauses, see triggering ESO events, toggle or inspect culprit addons, and track average/worst frame times and Lua memory trends over time. [Help: troubleshooting-and-performance#runtime-performance-monitoring]

- **CLI & AI Diagnostics Parity**: Added `mundus-cli diagnostics runtime` (`--view summary|spikes|trends`, `--addon`, `--event`, `--min-ms`, `--sort`, `--limit`), added `mundus-cli diagnostics clear --type runtime` (preserving startup load times and profiler settings), and included runtime telemetry in Markdown and JSON exports via `mundus-cli diagnostics export` and Desktop **Export Diagnostics**. [Help: troubleshooting-and-performance#runtime-performance-monitoring]

## 0.66.2

### Improvements

- **Automatic Submit-Time Timestamp**: Feedback tickets now capture your local and UTC submission date and time automatically at the moment you submit (or open in GitLab), removing the manual **Refresh Timestamp** button from the Feedback screen. [Help: troubleshooting-and-performance#submitting-feedback]

- **Detailed Hardware & Platform Diagnostics**: When **Include Local Platform & Hardware Info** is enabled, feedback tickets now include your OS version/distribution, CPU model and core count, total system RAM, and display resolution/scaling to help troubleshoot performance and UI issues—with full opt-out support to omit all local details. [Help: troubleshooting-and-performance#submitting-feedback]

### Fixes

- **Hidden Character & Account Scopes**: Fixed an issue where hiding inactive characters or accounts in **Manage ESO Accounts & Characters** did not persist across app restarts, settings changes, or Mundus updates. [Help: scopes-and-profiles#account-management]

- **Multi-Context Scope Visibility**: Preserved hidden scope selections from other game contexts (such as PTS or Live) and kept account-level hiding separate from individual character visibility when updating account settings.

### Documentation & Help

- **Feedback Guide Clarification**: Updated the **Submitting Feedback & Bug Tickets** guide to explain automatic submit-time timestamping and the optional hardware specifications included when local platform info is enabled. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.66.1

### Fixes

- **Upgrade Privacy Review Freeze**: Fixed an issue where upgrading to a new version of Mundus could open the **What's New** dialog over or alongside the **New Connected Features & Privacy Review** prompt, locking interactions and preventing players from saving preferences or dismissing the screen. [Help: privacy-and-security#upgrade-consent]

- **Privacy Preferences Saving & Recovery**: Fixed settings persistence so save errors are surfaced clearly instead of failing silently, added support for saving all nested privacy dropdowns from the upgrade review modal, improved scrolling on compact displays, and added a **Continue for This Session** fallback if local settings fail to save. [Help: privacy-and-security#upgrade-consent]

## 0.66.0

### Features

- **In-App Feedback & Bug Reporting**: Added a dedicated **Feedback** screen in the sidebar (with quick links from **About** and **Help**) so players can submit bug reports, troubleshooting issues, feature suggestions, and UI feedback directly from Mundus or via a pre-filled browser ticket. [Help: troubleshooting-and-performance#submitting-feedback]

- **Automatic Version, Date & Time Tagging**: Feedback tickets automatically capture your current Mundus version, submission date and time (local and UTC), and platform details so you never have to look them up or be asked for your version later. [Help: troubleshooting-and-performance#submitting-feedback]

- **Transparent Data Disclosure & Privacy Controls**: Added an explicit **What Information Is Captured & Submitted** panel with per-ticket toggles and **Settings -> Privacy** defaults, allowing you to exclude local platform info, version/timestamp metadata, or optional redacted diagnostics while still submitting feedback. [Help: troubleshooting-and-performance#submitting-feedback]

- **CLI Feedback Commands**: Added `mundus-cli feedback categories`, `mundus-cli feedback preview`, and `mundus-cli feedback submit` (with `--no-system-info`, `--no-version-info`, and `--include-diagnostics` flags) for full terminal parity. [Help: cli-reference]

### Documentation & Help

- **Feedback User Guide**: Added a step-by-step **Submitting Feedback & Bug Tickets** guide in **Help & User Guides** explaining feedback categories, automatic version tagging, privacy opt-out controls, and CLI usage. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.65.3

### Improvements

- **Unified Companion & Character Gear Quality Colors**: Companion gear slots now share the exact same ESO item quality color palette as your character's Gear Paper-Doll (**Fine / Green**, **Superior / Blue**, **Epic / Purple**, and **Legendary / Gold**), while armor weight (**Light**, **Medium**, **Heavy**) and gear type appear as neutral tags. [Help: characters#companions]

### Fixes

- **Per-Character Companion Ownership**: Fixed companion scanning so each character accurately reports only the companions they personally own (`Owned` vs. `Not Owned`), preventing account-wide collectibles or another character's gear and level from appearing on characters that have not unlocked those companions. [Help: characters#companions]

- **Unscanned Companion Status**: Characters without a companion scan remain clearly labeled as unscanned instead of displaying misleading `0/8` ownership totals. [Help: characters#companions]

## 0.65.2

### Features

- **Companion Levels & Gear Quality on Paper-Doll**: Companion Combat Level (`Level X / 20`, with a `Max` badge at Lv 20) now appears across the Active Companion banner, every companion roster card, and the Companion Gear Paper-Doll header and center card, alongside per-slot item quality badges (`Fine`, `Superior`, `Epic`). [Help: characters#companions]

- **Live SavedVariables Auto-Refresh**: Mundus Desktop now watches `MundusAdvisor.lua` directly and refreshes the Characters view automatically as soon as ESO saves updated character or companion snapshots to disk.

### Improvements

- **Account-Wide Companion Level & Gear Sync**: Improved SavedVariables parsing so companion level-ups and newer gear upgrades (even with the same number of equipped slots) propagate across all unlocked characters on your account, including companions unlocked on the account whose character quest is still pending.

## 0.65.1

### Improvements

- **Account-Wide Companion Gear Sync**: Sync scanned companion equipment and level across every character on the same account that has unlocked that companion, while keeping per-character unlock status and rapport accurate. [Help: characters#companions]

- **Addon Update Guidance**: Display a clear prompt on the Companions tab when a character's last scan was recorded by an older version of Mundus Advisor that did not yet include companion data. [Help: characters#companions]

## 0.65.0

### Features

- **Hide Inactive Profile Character Scopes**: Hide or disable deleted and retired ESO character scopes directly from **Manage Linked Characters**, the **Scope Selector** dropdown, **Manage Characters & Scopes**, or the CLI (`mundus-cli profiles hide-scope` / `unhide-scope` / `scopes`). [Help: scopes-and-profiles#character-linking]

- **Unassigned Character Scope Management**: Surface legacy or orphaned character entries from `AddOnSettings.txt` that no longer match an account in `ZO_Ingame.lua` so they can be hidden or linked like any other character. [Help: scopes-and-profiles#account-management]

### Fixes

- **Accurate Active Character Counts on Profiles**: Hidden character scopes are now excluded from profile linked-character counts, **Select All** character linking, and account-wide addon syncing so deleted characters no longer inflate your active character count.

## 0.64.0

### Features

- **Active Companion on Character Profiles**: Display your character's currently summoned companion directly on their roster card, hero banner, and Overview tab once scanned in-game. [Help: characters#companions]

- **Companion Ownership Roster**: View every Elder Scrolls Online companion for each character with `Has` and `Does Not Have` filters to see which companions are unlocked and which ones are still missing. [Help: characters#companions]

- **Companion Gear Paper-Doll**: Inspect all 12 companion equipment slots in a dedicated paper-doll layout with companion traits listed on every slot, trait count summaries, and color-coding by item type and armor weight (Light, Medium, Heavy, Jewelry, and Weapons/Shields). [Help: characters#companions]

- **CLI Companion Inspection**: Inspect active companions, unlock rosters, and equipped companion gear traits and weights from the terminal with `mundus-cli characters list` and `mundus-cli characters show <character> --section companions|companion-gear`. [Help: characters#cli]

### Documentation & Help

- **Character Showcase Guide**: Added documentation covering active companion tracking, companion unlock rosters, and the companion gear paper-doll color legend.

## 0.63.0

### Features

- **Mundus Advisor Inventory Ownership**: Mundus now reads saved scan data from the Mundus Advisor addon (`MundusAdvisor.lua`)—including character bags, banks, craft bag, house storage, collectibles, achievements, and Scribing unlocks—to show **In Bags**, **Collected**, and **Learned** ownership badges on Weekly Vendor items. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]

- **In-Game Weekly Reset Data Sync**: Added automatic export of live Weekly Vendor rotations to `Data/WeeklyResetOverride.lua` for Mundus Advisor's `weekly-reset` module whenever vendor data refreshes, along with a **Mundus Advisor Local Data Sync** toggle in **Settings &rarr; General** and the `mundus-cli vendors export-advisor` command. [Help: dashboard-and-vendors#in-game-tracker-mundus-advisor]

### Fixes

- **Script Vendor Ownership Detection**: Fixed an issue where Grimoires and Bound Focus, Signature, and Affix Scripts sold by Chronicler Firandil and Filer Ool remained marked as **Unowned** even after characters learned them. Mundus now matches Scribing prefixes, ESO Grimoire unlock achievements, Class Mastery achievements, and Script Mastery achievements accurately, while preventing unrelated achievements or crafting materials from triggering false ownership matches. [Help: dashboard-and-vendors#weekly-reset-tracker]

### Documentation & Help

- **Weekly Vendors & Advisor Guide**: Updated the Dashboard and Weekly Vendors help guide and CLI reference with Mundus Advisor inventory integration and local sync instructions.

## 0.62.4

### Improvements

- **CI & Build Pipeline Efficiency**: Scoped CI test, build, and deployment jobs to only affected projects using the Nx dependency graph, decoupled backend worker versioning from desktop releases, and sped up local pre-commit checks.

## 0.62.3

## 0.62.2

### Features

- **Public Weekly Vendors Web Page**: Added a public Weekly Vendor Rests web interface at `https://apps.bherville.com/mundus/vendors/` showing current and historical vendor stock for all six rotating ESO vendors with live reset countdowns, search, multi-facet filters, shareable filter URLs, and expandable ESO-Hub item details.

### Documentation & Help

- **Weekly Vendors Web Guide**: Documented the public Weekly Vendors web interface in the Dashboard & Weekly Reset Tracker guide. [Help: dashboard-and-vendors#weekly-vendors-on-the-web]

## 0.62.1

### Features

- **Public Weekly Vendors Web Page**: Added a public Weekly Vendor Rests web interface at `https://apps.bherville.com/mundus/vendors/` showing current and historical vendor stock for all six rotating ESO vendors with live reset countdowns, search, multi-facet filters, shareable filter URLs, and expandable ESO-Hub item details.

### Documentation & Help

- **Weekly Vendors Web Guide**: Documented the public Weekly Vendors web interface in the Dashboard & Weekly Reset Tracker guide. [Help: dashboard-and-vendors#weekly-vendors-on-the-web]

## 0.62.0

## 0.61.2

### Improvements

- **Unvisited Alt Portrait Busts**: Characters on the same account that have not been logged into yet now display their illustrated race/gender bust automatically as soon as Mundus Advisor runs on any character on that account. [Help: characters#portraits]

- **Class Emblem Portrait Option**: Added a secondary **Use Class Emblem** option in the portrait picker (and `mundus-cli characters portrait set-emblem`) to display the non-bust class/alliance icon for any character.

## 0.61.1

### Improvements

- **Character Portrait Busts**: Added the remaining 7 illustrated race/gender portrait busts (`Dunmer Female`, `Bosmer Male/Female`, `Khajiit Male/Female`, and `Redguard Male/Female`), completing illustrated coverage for all 10 playable ESO races. [Help: characters#portraits]

## 0.61.0

### Features

- **Character Showcase Page**: Added a new **Characters** view (`#/characters`) to browse characters across your ESO accounts, inspect attribute points and combat stats, review an equipped gear paper-doll with active set counts, and view equipped cosmetic collectibles. [Help: characters#overview]

- **Character Portraits & Auto-Capture**: Added layered character portraits combining locally stored manual/auto-captured ESO screenshots with race/gender illustrated busts and class/alliance emblem fallbacks, plus a portrait picker modal and automatic screenshot matching that never overwrites manual portraits. [Help: characters#portraits]

- **Characters Dashboard Widget**: Added a built-in **Characters** widget to the customizable Dashboard showing your roster summary and quick navigation to any character.

- **CLI Character Commands**: Added `mundus-cli characters` subcommands (`list`, `show`, `screenshots`, `portrait set`, `portrait clear`, `portrait capture-status`) for inspecting character data and managing local portraits from the terminal.

### Documentation & Help

- **Character Showcase Guide**: Added a comprehensive Character Showcase help article and updated the Getting Started, Scopes & Profiles, and CLI Reference guides.

## 0.60.1

### Fixes

- **Mundus Advisor Detection**: Automatically recognizes **Mundus Advisor** in your ESO AddOns folder even when installed manually without Mundus metadata, so it is included in update checks.

- **Mundus Addon Update Checks**: Uses proper version ordering when comparing installed and available Mundus addon releases, preventing missed updates or false downgrade prompts.

- **Fresh Update Results**: Clicking **Check Updates** now bypasses cached registry responses so newly published Mundus addon releases appear right away.

## 0.60.0

### Features

- **Weekly Reset Tracker (The Golden's Assistant)**: Added tracking support for **Dalvin Lindres (The Golden's Assistant)** alongside The Golden in Cyrodiil, including live weekly scraping of overflow PvP jewelry stock, historical rotation appearances, Desktop Dashboard & CLI filtering (`golden_assistant`), and weekend reset countdowns. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.59.2

## 0.59.1

### Improvements

- **Vendor Appearance History & Accurate Debut Tracking**: Seeded comprehensive canonical appearance history for recurring weekly vendor items across Golden Vendor, Luxury Furnisher, and Filer Ool. Recurring stock items now accurately display historical appearance counts and last-seen timestamps, ensuring only genuine debuts receive the `★ Vendor Debut` badge.

## 0.59.0

### Features

- **Owned Item Detection**: Weekly vendor cards now detect whether you already own, have learned, or have collected an item in your Stickerbook by automatically scanning local `SavedVariables` (_Inventory Insight_, _Character Knowledge_, and _Item Set Browser_). [Help: dashboard-and-vendors#filtering--historical-rotations]

- **Manual Ownership Toggles**: One-click manual toggle allows you to mark or unmark any vendor item as owned or unowned directly from its card or within its slide-down drawer.

- **Unowned Only Filter**: Quick filter toggle added to the persistent toolbar across both Current Inventory and Archive tabs to instantly narrow down stock to items you still need.

- **Vendor Debut & New in ESO Badges**: Items making their first appearance in a vendor's rotation history receive a distinctive `★ Vendor Debut` badge, and items introduced in recent game updates receive a `New in ESO` badge.

- **Vendor Appearance History**: The slide-down item drawer now displays total historical appearances and the date the item was last sold by that vendor.

- **CLI Commands & Flags**: Added `--unowned-only` flag to `mundus-cli vendors list` alongside `mundus-cli vendors own <name>` and `mundus-cli vendors unown <name>` subcommands. [Help: cli-reference#vendors]

### Fixes

- **Email Verification on Profile Update**: Automatically generate verification codes and dispatch confirmation emails when adding or updating a discovery email address in Settings -> Privacy.

- **Verification Code Prompt**: Instantly display the 6-digit verification code input and resend cooldown in the Social Profile settings view upon saving an unverified or updated email address.

- **Cloudflare Access JWT Cryptographic Verification**: Implemented cryptographic RS256 signature verification against Cloudflare Access published public JWKS (`/cdn-cgi/access/certs`), preventing assertion spoofing and forged admin requests.

- **Dedicated Admin Route Prefix**: Enforced `/mundus/admin/api/` as the only valid path for admin operations, preventing any admin request from slipping past Cloudflare Access edge policies.

- **Friend Request Integrity & Abuse Mitigation**: Enforced server-side validation to verify an incoming pending request exists before allowing relationship state transitions to accepted, verified target existence and discoverability mode, added rate limiting, and prevented downgrading accepted friendships.

- **Cryptographic OTP Generation & Timing Attack Mitigation**: Switched email verification and account recovery one-time passcodes to cryptographically secure `crypto.getRandomValues` and timing-safe hash comparisons.

- **Account Recovery Hardening**: Required that account email addresses be verified (`email_verified = 1`) before dispatching account recovery OTP codes.

- **Search Scraping Prevention**: Escaped SQL wildcard characters (`%`, `_`) and required a minimum 2-character query length to prevent bulk user scraping. Removed exact email matches from public search.

- **Internal Error Masking**: Sanitized database error messages to prevent exposing internal D1 schema and engine details to clients.

- **Admin Proxy Header Sanitization**: Allowlisted forwarded HTTP headers when proxying to `pages.dev` to prevent credential leakage.

- **File Permissions Hardening**: Restricted local configuration and backup file permissions from `0644` to `0600` (`user-only`) to protect stored social tokens and player variables.

- **Security Headers**: Added `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Strict-Transport-Security` headers to Worker responses.

## 0.58.0

### Features

- **Weekly Reset Tracker Item Cards & Depiction Icons**: Item depiction thumbnails from ESO-Hub are now displayed directly within vendor item cards with quality-colored frames (`Legendary`, `Epic`, `Superior`, `Fine`), privacy-governed loading (`remote_media`), and category vector fallbacks. [Help: dashboard-and-vendors#weekly-reset-tracker]

- **Slide-Down Tooltip Drawers**: Clicking any vendor item card smoothly expands an inline details drawer showing set bonuses `(1 item)`–`(5 items)`, furnishing dimensions, scribing script effects, quality, bind types, and direct links to ESO-Hub. [Help: dashboard-and-vendors#filtering--historical-rotations]

- **Archive Starring & Watchlist Stock Highlighting**: Players can now star items directly within the Archive tab to track past appearances. In the Watchlist tab, items currently offered by a weekly vendor are highlighted under "Available This Week (In Stock)" with vendor location, pricing, and live reset timers. [Help: dashboard-and-vendors#item-watchlist--notifications]

### Improvements

- **Unified Filter Toolbar & Layout Parity**: Search, vendor selection, and currency filters now persist across Current Inventory, Archive, and Watchlist for a cohesive, consistent browsing experience.

- **Archive Historical Pricing**: Past vendor rotations now display prices formatted as "Historical Price" indicators on both cards and slide-down details.

## 0.57.3

## 0.57.2

### Improvements

- **Dynamic Weekly Vendor Synchronizer**: Automated rotating vendor inventory discovery across all weekly merchants (Adhazabi Aba-daro / The Golden, Zanil Theran / Luxury Furnisher, and Filer Ool / Infinite Archive). Wares now sync dynamically in real time and automatically accommodate expanded stock of any size (such as Whitestrake's Mayhem with 60+ PvP jewelry sets) without requiring manual item cataloging or hardcoded updates. [Help: dashboard-and-vendors#weekly-reset-tracker]

- **Automated Hourly Rotation Scraper**: Cloudflare Worker now executes hourly background synchronizations and on-demand refresh triggers, automatically archiving past rotation cycles and serving up-to-date item pricing, trait metadata, and icons directly to Desktop and CLI clients. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.57.1

### Fixes

- **Weekly Vendor Inventory**: Expanded the Golden Vendor inventory to include the full catalog of legendary Whitestrake's Mayhem Alliance War rings and monster sets.

- **Vendor Feed Routing**: Corrected feed server routes in the Cloudflare Worker to serve live and historical vendor rotations without 404 errors.

- **Offline Reliability**: Added built-in baseline vendor rotations and graceful fallbacks when offline or loading archives.

## 0.57.0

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

### Improvements

- **Release Automation**: Optimized Backblaze B2 binary uploads by disabling keep-alive socket reuse, disabling `Expect: 100-continue` handshake delays, and buffering payloads upfront to prevent gateway stalls and timeouts.

## 0.56.8

### Features

- **Unlink Addon**: Added a dedicated "Unlink Addon" action to the addon card action menu, Addon Details Modal, and CLI (`mundus-cli unlink <folder-or-id>`). This allows players to cleanly unlink any mistakenly linked addon back to an unmanaged local addon in one click without affecting other addons. [Help: managing-addons#unmanaged-and-conflicts]

### Fixes

- **Duplicate Linked Addon Deduplication**: Added automatic self-healing deduplication when multiple local folders claim the same catalog addon ID. The primary canonical folder retains its managed status while secondary or companion folders automatically have duplicate metadata removed and revert to unmanaged state. [Help: managing-addons#unmanaged-and-conflicts]

- **Archive Directory Validation During Auto-Linking**: `AutoLinkUnmanaged` and `AnalyzeUnmanaged` now verify ESOUI top-level archive directories (`UIDir`), preventing unrelated companion or scanner addons from falsely matching catalog entries whose archives extract different folders.

- **Update Version Equality Check**: Addons whose installed version matches the latest remote version no longer display a false "Update Available" banner or update comparison (`vX → vX`).

- **Minion Import Primary Directory Gating**: Importing addon configurations from Minion now links only the primary folder of multi-folder addons instead of linking all sub-directories to the same addon ID.

## 0.56.7

### Fixes

- **Addon Uninstallation**: Fixed a React hook ordering error when opening the uninstall or dependency confirmation modal from the addon details panel. [Help: managing-addons#uninstalling]

## 0.56.6

### Fixes

- **Addon Uninstallation**: Fixed an issue where the uninstall confirmation modal rendered behind the addon details panel and blur overlay when uninstalled from the details view, ensuring it renders on top and does not dismiss both the panel and modal when clicking outside. [Help: managing-addons#uninstalling]

## 0.56.5

### Improvements

- **Release Automation**: Added connection, socket, and request timeouts alongside exponential backoff stream retries to B2 release artifact uploads, ensuring stalled TCP streams fail fast and retry cleanly without timing out the pipeline runner.

- **Continuous Integration**: Added automatic job retry directives for runner timeouts to release and build jobs, and hardened release job retries to be idempotent when version bumps were previously pushed to remote.

## 0.56.4

### Features

- **Source Filtering in My Addons**: Added an "All Sources" dropdown filter to the My Addons view, enabling instant filtering between ESOUI, Mundus, and Unmanaged addons.

- **Search Syntax Aliases**: Added `source:` and `src:` tag aliases for `provider:` (e.g. `source:mundus`, `source:esoui`, `source:bherville`) across search queries and autocomplete suggestions. [Help: managing-addons#installed-addons]

### Fixes

- **Mundus Companion Addon Linking**: Resolved an issue where Mundus companion addons (Mundus Inspector, Mundus Profiler, and Mundus Reporter) were mistakenly flagged with folder collisions or listed under unknown creators. Official Mundus companion addons now automatically self-heal their metadata, display creator `Bherville`, and properly link to the Mundus catalog. [Help: managing-addons#unmanaged-and-conflicts]

- **Manifest Metadata Preservation**: Ensured author, version, and description metadata from local ESO addon manifests are always preserved and backfilled when unmanaged conflicts or local links are analyzed.

## 0.56.3

### Fixes

- **Dependency Resolution**: Fixed exact-match addon library dependencies (e.g. `LibNotification`) resolving to unrelated fuzzy-matched addons (e.g. `Zolan's Chat Notifications`). `SearchDependency` now includes exact matches in `Results` instead of breaking early, prioritizes `UIDir` and category 53 (Libraries), filters out non-library false positives for `Lib*` searches, and preserves the requested dependency name in the desktop resolution modal.

## 0.56.2

### Fixes

- **What's New Content**: Fixed What's New release highlights displaying notes from the previous version rather than the newly installed version. The CI pipeline now propagates generated changelogs to compilation jobs, synthesizes pending changesets during builds, synchronizes release notes across packages, and prevents the frontend parser from showing stale previous releases when skipping or upgrading versions.

## 0.56.1

### Patch Changes

- Separate social profile discoverability from incoming addon sharing permissions and expose both controls in the desktop app and CLI.

## 0.56.0

### Minor Changes

- Remove addon folder names from free-text search to eliminate false positives when searching by display title, and add a dedicated `folder:` (alias `dir:`) search filter tag.

## 0.55.0

### Features

- **AI Diagnostics Export**: Added the ability to export full diagnostic telemetry across all tabs (Load Impact, Error Logs, Hook Conflicts, and Environment Context) formatted as structured Markdown (ideal for pasting into AI reasoning agents like Claude, Gemini, or ChatGPT) or JSON.

- **Error Log Date Formatting & Sorting**: Error Logs now display complete localized dates and times (not just times) with relative time badges, and include sorting controls (**Newest First**, **Oldest First**, **Most Frequent**, **Least Frequent**).

- **Diagnostic History Management**: Added one-click **Clear Logs** and **Clear Hooks** buttons to reset historical telemetry from `SavedVariables` for clean testing runs.

- **CLI Diagnostics Parity**: Introduced `mundus-cli diagnostics` with subcommands `load`, `errors`, `hooks`, `export`, and `clear`.

## 0.54.0

### Features

- **Redesigned What's New Dialog**: Introduced a modernized release highlights experience featuring a top feature hero showcase card, categorized badges (Features, Improvements, Fixes), and integrated guide triggers linking directly into the Help Center.

- **Multi-Version Catch-up**: Added release version tabs in the What's New dialog when skipping versions between updates, allowing players to review highlights from every intermediate release.

### Improvements

- **Unified Release Notes Generation**: Upgraded changelog tooling to aggregate cross-package release notes into the desktop application, eliminating empty release notes and omitting raw developer commit hashes.

- **Changeset Authoring Standards**: Added steering guidelines in `AGENTS.md` and repository tooling to ensure all future release notes remain user-focused, structured, and documentation-linked.

- Refactor Addon Profiles: fix character linking persistence and case sensitivity, add profile duplication and renaming, introduce sub-profiles with parent-child inheritance and cascading sync, clarify Profile vs Scope terminology, and improve in-situ profile capture and editing indicators.

## 0.53.3

### Patch Changes

- fix(help): fix markdown table pipes, strip html comments, and render keyboard keycaps cleanly

## 0.53.2

### Patch Changes

- fix(help): use remark-github-blockquote-alert for standard GitHub alert callouts without custom parsing

## 0.53.1

### Patch Changes

- fix(desktop): fix addon dates showing as 1/21/1970 due to epoch seconds handling

## 0.53.0

### Minor Changes

- Add rich, dynamic Help & User Guide framework with automated doc generation, retroactive app coverage, and steering enforcement (#89)

### Patch Changes

- Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

### Minor Changes

- Extract ESO file formats into dedicated non-regex esoparse library (#88).
  Provides structured parsing and AST decoding for AddOn manifests, AddOnSettings.txt, SavedVariables (ZO_Ingame.lua, error logs, hook collisions, profiler data), and ESO text formatting (color codes and grammar tags).

## 0.51.1

### Patch Changes

- Fix addon disabling logic to correctly format ESO AddOnSettings.txt and resolve folder names. Add per-account and per-character addon scopes, copy-from scope system, role-based profiles (templates), and persistent character-to-profile linking across Desktop UI and CLI.

## 0.51.0

### Minor Changes

- Unify and refactor tagging and search framework across core, CLI, and desktop with structured query parsing (`search-query-parser`, `google/shlex`), fuzzy ranking (`lithammer/fuzzysearch`, `Fuse.js`), and string similarity metrics (`adrg/strutil`, `fatih/camelcase`).

## 0.50.1

### Patch Changes

- Fix multi-row addon update highlighting and row duplication when updating addons in My Addons

## 0.50.0

### Minor Changes

- Automatic email verification dispatch on registration, interactive web verification click endpoint, and email verification resend capability with rate limiting and cooldowns across Desktop and CLI.

## 0.49.0

### Minor Changes

- Implement social account recovery via Resend transactional emails & 6-digit OTP, portable recovery keys (`mundus-key-v1:...`), automatic SavedVariables backup identity embedding, and 365-day handle dormancy reclamation.

## 0.48.1

### Patch Changes

- Update active toggle color to green and not active toggle color to red.

## 0.48.0

### Patch Changes

- Social Inbox: show pending sent friend requests, add numbered badges on the Inbox button/tabs, fix missed toasts for the first incoming item, and persist the "social profile was reset" warning as an Inbox system notice

## 0.47.4

### Patch Changes

- Fix SocialOnboardingModal reopening immediately on Skip for Now by tracking session suppression

## 0.47.3

### Patch Changes

- Fix friends and blocked users list decoding bug and show blocked users empty state in Inbox and Privacy settings

## 0.47.2

### Patch Changes

- Fix discoverability & privacy dropdown contrast and readability by enforcing appearance reset and dark scheme styling.

## 0.47.1

### Patch Changes

- fix(social): fix friend request acceptance, improve blocked users discoverability, enrich shared addon details, and rename to Inbox

## 0.47.0

## 0.46.1

### Patch Changes

- Add repository AI steering guidelines (`AGENTS.md`) and automated privacy opt-out enforcement tests.

## 0.46.0

### Minor Changes

- Add user blocking controls across desktop/worker and provide full social feature parity in CLI.

## 0.45.1

### Patch Changes

- Fix social push notifications, friend request delivery, and real-time inbox state across worker, desktop backend, and frontend.

## 0.45.0

### Minor Changes

- feat(social): allow users to set and manage social discovery email in onboarding and privacy settings

## 0.44.1

### Patch Changes

- feat(desktop): add session and permanent dismissal options to What's New dialog and Settings toggle (#66)

## 0.44.0

### Minor Changes

- feat(privacy,social): enhance social handle onboarding, unify privacy settings UI, and automate new privacy feature prompts (#74)

### Patch Changes

- Updated addon updating/upgrading color from purple to bright green across status badges and card borders.

## 0.43.2

## 0.43.1

## 0.43.0

### Minor Changes

- refactor(privacy): create declarative privacy and external services framework (#73)

- feat(social): implement in-app addon sharing and social inbox (#70)

- feat(social-admin): add social db admin interface and API, and enforce privacy opt-outs (#72)

## 0.42.2

### Patch Changes

- fix(desktop): allow clicking addons in author details modal (#68)

## 0.42.1

### Patch Changes

- Overhaul CI pipeline, runner config, and dependency caching to dramatically reduce build times and prevent OOM/node resource starvation

- Fix silent desktop launch crashes caused by concurrent config and manager access.

## 0.42.0

### Minor Changes

- feat(deps): prompt and clean up orphaned library dependencies on addon uninstall (#64)

## 0.41.0

### Minor Changes

- feat(whats-new): add post-upgrade "What's New" modal with changelog parsing and unified prompt suppression (#65)

## 0.40.0

### Minor Changes

- feat(privacy): add privacy settings page and onboarding wizard step with outside service opt-outs (#63)

## 0.39.2

### Patch Changes

- feat(share): add fast-path local resolution for compact stateless short links (`/s/a_<id>`, `/s/l_<data>`)

## 0.39.1

### Patch Changes

- fix(share): support browser normalized URIs with trailing slashes and reliable window focus

- Support browser-normalized deep links containing a trailing slash before the query string (`mundus://import/?ids=...`, `mundus://list/?ids=...`).

- Add case-insensitive scheme matching (`mundus://`, `mundus:`) for CLI args and second instance launches.

- Bring Mundus to the foreground and focus the window via `WindowSetAlwaysOnTop` toggle on second instance activation.

- fix(share): support browser normalized URIs with trailing slashes and reliable window focus

  - Support browser-normalized deep links containing a trailing slash before the query string (`mundus://import/?ids=...`, `mundus://list/?ids=...`).
  - Add case-insensitive scheme matching (`mundus://`, `mundus:`) for CLI args and second instance launches.
  - Bring Mundus to the foreground and focus the window via `WindowSetAlwaysOnTop` toggle on second instance activation.

## 0.39.0

### Minor Changes

- feat(share): integrate URL shortener service and shared addon list import modal (#62)

- **URL Shortener Service Integration**:

- `libs/core/share`: `BuildAddonWebLink` and `BuildListWebLink` request compact short links (`https://apps.bherville.com/s/:slug`) via the Cloudflare Worker URL shortener service, with automatic graceful fallback to direct URLs when offline or unreachable.

- `libs/core/buildconfig`: Added shortener endpoints and CDN URL helper methods (`GetShortBaseURL`, `GetShortenEndpoint`).

- `libs/core/share`: Enhanced `share.Parse` to recognize short links (`/s/:slug` and `/mundus/s/x/:slug`) and resolve their target payloads via the resolution API.

- **Shared Addon List Import Modal**:

- Reused `ImportWizardModal` at the root `App.tsx` level so shared addon lists can be previewed, reviewed, and installed regardless of the currently active view or whether any addons are installed yet.

- Added configurable modal `title`, `subtitle`, and `confirmText` props (e.g., "Shared Addon List", "Install Selected").

- Integrated `openShareLink` into the Browse view "Direct Install via URL or ID" input and the Installed view actions menu ("Open Shared Link...").

- Enhanced protocol and argument handling to support `mundus://`, `http://`, and `https://` URIs with quote trimming across CLI invocations and second instance launches.

- feat(share): integrate URL shortener service and shared addon list import modal (#62)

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

### Patch Changes

- Register mundus:// URL protocol scheme in Windows installer (NSIS) and clean up on uninstall.

## 0.38.0

### Minor Changes

- feat(share): add addon sharing and list sharing via web links and mundus:// protocol

- Created core `share` package supporting single addon and addon list links with validation and compression

- Added web share URL generator using `https://apps.bherville.com/mundus/s/...`

- Added Share buttons to addon details modal, card action menu, and installed addons view

- Integrated deep link handler in desktop app to automatically preview shared addon lists via the import wizard

- Added CLI commands: `mundus-cli share [<id>|--all] [--raw]` and `mundus-cli import-link <url|uri>`

- Registered macOS `CFBundleURLTypes` in `Info.plist` and Wails `OnUrlOpen` hook

- Added Linux package post-install MIME/desktop database update scripts

- feat(share): add addon sharing and list sharing via web links and mundus:// protocol

  - Created core `share` package supporting single addon and addon list links with validation and compression
  - Added web share URL generator using `https://apps.bherville.com/mundus/s/...`
  - Added Share buttons to addon details modal, card action menu, and installed addons view
  - Integrated deep link handler in desktop app to automatically preview shared addon lists via the import wizard
  - Added CLI commands: `mundus-cli share [<id>|--all] [--raw]` and `mundus-cli import-link <url|uri>`
  - Registered macOS `CFBundleURLTypes` in `Info.plist` and Wails `OnUrlOpen` hook
  - Added Linux package post-install MIME/desktop database update scripts

## 0.37.0

### Minor Changes

- feat(cdn): update releases and addons endpoints to apps.bherville.com

- Set default Cloudflare releases base URL to `https://apps.bherville.com/mundus`

- Set default Cloudflare addons base URL to `https://apps.bherville.com/mundus-addons`

- Added legacy fallback support to updater and addons client for `mundus.bherville.com`

- Updated marketing/landing UI (`apps/web`) links to point to `apps.bherville.com/mundus-addons`

- Updated `tools/cloudflare-purge.js` to purge both primary (`apps.bherville.com/mundus`) and legacy (`mundus.bherville.com/releases`) cache prefixes and files

- Added direct worker Cache API invalidation via `Cache-Control: no-cache` requests

- Configured CI variables in `.gitlab-ci.yml` pointing to `https://apps.bherville.com`

- feat(cdn): update releases and addons endpoints to apps.bherville.com

  - Set default Cloudflare releases base URL to `https://apps.bherville.com/mundus`
  - Set default Cloudflare addons base URL to `https://apps.bherville.com/mundus-addons`
  - Added legacy fallback support to updater and addons client for `mundus.bherville.com`
  - Updated marketing/landing UI (`apps/web`) links to point to `apps.bherville.com/mundus-addons`
  - Updated `tools/cloudflare-purge.js` to purge both primary (`apps.bherville.com/mundus`) and legacy (`mundus.bherville.com/releases`) cache prefixes and files
  - Added direct worker Cache API invalidation via `Cache-Control: no-cache` requests
  - Configured CI variables in `.gitlab-ci.yml` pointing to `https://apps.bherville.com`

## 0.36.3

### Patch Changes

- Fix addon update check not running/updating on startup and prevent update checks/installs from blocking the queue and freezing the UI

## 0.36.2

### Patch Changes

- Version bump

## 0.36.1

### Patch Changes

- Allow installing, updating, and uninstalling addons directly from the creator profile popup modal.

## 0.36.0

### Minor Changes

- Added screenshots for addons in the Addon Details Modal:

- Added `AddonScreenshot` type and metadata structure in backend core.

- Implemented scraping and 24-hour caching of ESOUI landing page screenshots.

- Added `AddonScreenshotGallery` component and integrated it into `AddonDetailsModal` with an interactive, responsive thumbnail gallery and in-app Lightbox viewer.

- Implemented a comprehensive Creator & Author discovery system:

- Added "Follow Creator" capability to persist followed authors locally and in backups.

- Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.

- Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.

- Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.

- Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

- Added screenshots for addons in the Addon Details Modal:
  - Added `AddonScreenshot` type and metadata structure in backend core.
  - Implemented scraping and 24-hour caching of ESOUI landing page screenshots.
  - Added `AddonScreenshotGallery` component and integrated it into `AddonDetailsModal` with an interactive, responsive thumbnail gallery and in-app Lightbox viewer.

- Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

## 0.35.0

### Minor Changes

- Implemented a comprehensive Creator & Author discovery system:

- Added "Follow Creator" capability to persist followed authors locally and in backups.

- Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.

- Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.

- Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.

- Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

- Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

### Patch Changes

- Added upgrading status and visual animations for addons during updates:

- Addons undergoing updates stay at the top of the list when sorted by "Needs Attention".

- Added an active "Upgrading" status badge with a spinning loader and animated pulse.

- Added a purple pulsing glowing border animation on the addon cards during the upgrade process.

- Added upgrading status and visual animations for addons during updates:
  - Addons undergoing updates stay at the top of the list when sorted by "Needs Attention".
  - Added an active "Upgrading" status badge with a spinning loader and animated pulse.
  - Added a purple pulsing glowing border animation on the addon cards during the upgrade process.

## 0.34.0

### Minor Changes

- Implemented a comprehensive Creator & Author discovery system:

- Added "Follow Creator" capability to persist followed authors locally and in backups.

- Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.

- Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.

- Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.

- Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

- Implemented a comprehensive Creator & Author discovery system:
  - Added "Follow Creator" capability to persist followed authors locally and in backups.
  - Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
  - Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
  - Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
  - Integrated cross-provider author identity linking to unify profiles from multiple addon providers.

## 0.33.7

### Patch Changes

- Eliminated visible console window popups during the Windows automatic update and NSIS installer setup process while preserving required application shutdown behavior:

- Updated the NSIS installer script (`tools/installer/mundus.nsi`) to use the `nsExec::Exec` plugin instead of `ExecWait` when running `taskkill` to terminate running instances of `mundus.exe` and `mundus-cli.exe`. This ensures existing application processes are closed silently without popping up a visible DOS/command prompt window prior to overwriting or removing files during installation, upgrade, or uninstallation.

- Added silent pre-termination of `mundus.exe` and `mundus-cli.exe` to `.onInit` and `un.onInit` installer/uninstaller initialization hooks so processes are cleanly stopped before previous installations are removed or files are replaced.

- Updated `apps/desktop/updater.go` on Windows to set `CREATE_NO_WINDOW` (`SysProcAttr.HideWindow = true`) when spawning `cmd.exe /c start` to launch `MundusSetup.exe`. This prevents `cmd.exe` from flashing a command prompt window while still ensuring `ShellExecute` correctly triggers the UAC elevation prompt for `MundusSetup.exe`.

- Eliminated visible console window popups during the Windows automatic update and NSIS installer setup process while preserving required application shutdown behavior:
  - Updated the NSIS installer script (`tools/installer/mundus.nsi`) to use the `nsExec::Exec` plugin instead of `ExecWait` when running `taskkill` to terminate running instances of `mundus.exe` and `mundus-cli.exe`. This ensures existing application processes are closed silently without popping up a visible DOS/command prompt window prior to overwriting or removing files during installation, upgrade, or uninstallation.
  - Added silent pre-termination of `mundus.exe` and `mundus-cli.exe` to `.onInit` and `un.onInit` installer/uninstaller initialization hooks so processes are cleanly stopped before previous installations are removed or files are replaced.
  - Updated `apps/desktop/updater.go` on Windows to set `CREATE_NO_WINDOW` (`SysProcAttr.HideWindow = true`) when spawning `cmd.exe /c start` to launch `MundusSetup.exe`. This prevents `cmd.exe` from flashing a command prompt window while still ensuring `ShellExecute` correctly triggers the UAC elevation prompt for `MundusSetup.exe`.

## 0.33.6

### Patch Changes

- Added support for custom URL protocol scheme `mundus://` to handle direct addon installations from the web application:

- Implemented a cross-platform `protocol` package in `core` that registers the `mundus://` protocol handler in the OS (Windows Registry for current user under HKCU; XDG desktop handler and MIME association for Linux).

- Enabled `SingleInstanceLock` in the Wails desktop backend to handle subsequent scheme invocations by unminimizing/showing the running instance and forwarding deep links via Wails events.

- Added a `protocol` command group to `mundus-cli` for scriptable manual registration and unregistration.

- Updated the React desktop frontend to handle both startup launch URIs and runtime `mundus-uri` events, resolving dependencies and initiating addon installations automatically.

- Upgraded Wails to v2.13.0 across core and desktop backend to align with the latest CLI version.

- Added support for custom URL protocol scheme `mundus://` to handle direct addon installations from the web application:
  - Implemented a cross-platform `protocol` package in `core` that registers the `mundus://` protocol handler in the OS (Windows Registry for current user under HKCU; XDG desktop handler and MIME association for Linux).
  - Enabled `SingleInstanceLock` in the Wails desktop backend to handle subsequent scheme invocations by unminimizing/showing the running instance and forwarding deep links via Wails events.
  - Added a `protocol` command group to `mundus-cli` for scriptable manual registration and unregistration.
  - Updated the React desktop frontend to handle both startup launch URIs and runtime `mundus-uri` events, resolving dependencies and initiating addon installations automatically.
  - Upgraded Wails to v2.13.0 across core and desktop backend to align with the latest CLI version.

## 0.33.5

### Patch Changes

- Create and deploy a new Cloudflare Pages website under `apps/web` hosted at `https://mundus.bherville.com`. This website serves as the landing and download page for the Mundus Elder Scrolls Online addon manager, styling it to match the Mundus Addons registry interface.

## 0.33.4

### Patch Changes

- Added support for silent background auto-upgrades on Windows by passing the `/S` flag to `MundusSetup.exe` and implementing a `/RUN` flag in the NSIS installer to automatically restart the application after installation.

## 0.33.3

### Patch Changes

- fix(ci): improve Cloudflare CDN cache purging and set explicit cache-control headers on upload.

- Added a post-purge verification step to `cloudflare-purge.js` with a zone-wide `purge_everything` fallback.

- Added explicit `Cache-Control` metadata (with short max-age/s-maxage TTLs) in `b2-upload.js` to override B2's default 24h caching on the edge.

- fix(ci): improve Cloudflare CDN cache purging and set explicit cache-control headers on upload.

  - Added a post-purge verification step to `cloudflare-purge.js` with a zone-wide `purge_everything` fallback.
  - Added explicit `Cache-Control` metadata (with short max-age/s-maxage TTLs) in `b2-upload.js` to override B2's default 24h caching on the edge.

## 0.33.2

### Patch Changes

- fix(ci): target `/releases` path prefix when purging Cloudflare CDN cache

  When `cloudflare-cache-purge` ran during the release pipeline, it constructed purge URLs using `MUNDUS_CDN_URL` (`https://mundus.bherville.com`) without appending the `/releases` path prefix. As a result, Cloudflare CDN kept serving older cached release binaries (such as `MundusSetup.exe`), which caused checksum verification failures during app upgrades. This fix ensures purge URLs correctly target the `/releases` subdirectory or utilize `MUNDUS_RELEASES_URL` when provided.

  Additionally, because Cloudflare caches large executable binaries (such as `MundusSetup.exe`) using Slice / Range requests, individual URL purging does not invalidate chunked range sub-keys. The purge script now executes a prefix purge (`prefixes: ["https://mundus.bherville.com/releases/"]`) before batch file purging to ensure all chunked and range variations are cleared from edge nodes.

## 0.33.1

### Patch Changes

- fix(ci): target `/releases` path prefix when purging Cloudflare CDN cache

  When `cloudflare-cache-purge` ran during the release pipeline, it constructed purge URLs using `MUNDUS_CDN_URL` (`https://mundus.bherville.com`) without appending the `/releases` path prefix. As a result, Cloudflare CDN kept serving older cached release binaries (such as `MundusSetup.exe`), which caused checksum verification failures during app upgrades. This fix ensures purge URLs correctly target the `/releases` subdirectory or utilize `MUNDUS_RELEASES_URL` when provided.

## 0.33.0

### Minor Changes

- # Live Interactive Addon Search in Browse View

  Implement dynamic, real-time filtering and search updates on the Browse page (`BrowseView.tsx`) to provide instant user feedback as search queries are typed:

- **Instant Client-Side Token Filtering**: Merges in-memory `browsedAddons` and existing `catalog` results without duplicates, filtering them dynamically against user search tokens (matching across addon name, author, and description) on every keystroke with zero latency.

- **Debounced Backend Search**: Introduces a 300ms debounced trigger for `fetchCatalog(query)` during typing. This ensures seamless remote catalog updates for external providers while eliminatingUI flickering or unnecessary IPC/network overhead.

- **Automatic State Reset**: Resets visible item count for infinite scrolling dynamically upon query changes, ensuring users immediately see top-ranked matches without needing manual form submission.

- # Separate Disk Cache Directories per Provider

  Reorganize provider-specific disk cache files to follow a modular, separated directory structure under the main application config path:

- **Modular Cache Location**: Move all cache files for the ESOUI provider from the legacy path `<configDir>/mundus/` to a structured directory at `<configDir>/Mundus/providers/esoui/cache/`. This contains `filelist.json`, `categorylist.json`, and the `details/` subdirectory.

- **Provider Cache Utility Helpers**: Add `GetProviderCacheDir(providerName)` and `ClearProviderCacheDir(providerName)` utility functions to the core `provider` package to establish a clean standard for future addon provider implementations.

- **Legacy Cache Deletion**: Automatically delete stale files and clean up the empty legacy `<configDir>/mundus/` directory upon initialization of the ESOUI client to free disk space and avoid redundant files.

- # Live Interactive Addon Search in Browse View

  Implement dynamic, real-time filtering and search updates on the Browse page (`BrowseView.tsx`) to provide instant user feedback as search queries are typed:

  - **Instant Client-Side Token Filtering**: Merges in-memory `browsedAddons` and existing `catalog` results without duplicates, filtering them dynamically against user search tokens (matching across addon name, author, and description) on every keystroke with zero latency.
  - **Debounced Backend Search**: Introduces a 300ms debounced trigger for `fetchCatalog(query)` during typing. This ensures seamless remote catalog updates for external providers while eliminatingUI flickering or unnecessary IPC/network overhead.
  - **Automatic State Reset**: Resets visible item count for infinite scrolling dynamically upon query changes, ensuring users immediately see top-ranked matches without needing manual form submission.

- # Separate Disk Cache Directories per Provider

  Reorganize provider-specific disk cache files to follow a modular, separated directory structure under the main application config path:

  - **Modular Cache Location**: Move all cache files for the ESOUI provider from the legacy path `<configDir>/mundus/` to a structured directory at `<configDir>/Mundus/providers/esoui/cache/`. This contains `filelist.json`, `categorylist.json`, and the `details/` subdirectory.
  - **Provider Cache Utility Helpers**: Add `GetProviderCacheDir(providerName)` and `ClearProviderCacheDir(providerName)` utility functions to the core `provider` package to establish a clean standard for future addon provider implementations.
  - **Legacy Cache Deletion**: Automatically delete stale files and clean up the empty legacy `<configDir>/mundus/` directory upon initialization of the ESOUI client to free disk space and avoid redundant files.

### Patch Changes

- Add Go telemetry parsing and frontend views (Error Logs, Hook Conflicts tabs) for the new `mundus-reporter` and `mundus-inspector` companion addons.

## 0.32.4

### Patch Changes

- Align Mundus registry Go client with the new root-level B2 bucket path structure, removing hardcoded /addons prefixes from manifest and index queries. Add verbose logging of purged URLs to the Cloudflare CDN cache purge script.

- Fix persistent out-of-date addon status after upgrade by bypassing the 24-hour disk cache in `GetDetails()` if the cached details are stale compared to `filelist.json`. Ensure manual clicks of the "Check Updates" button invalidate all on-disk metadata caches (`filelist.json`, `categorylist.json`, and `details/`) to force a clean update check.

- # Release Artifact Lifecycle & Cloudflare Cache Purging Separation

- **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.

- **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

- # Release Artifact Lifecycle & Cloudflare Cache Purging Separation
  - **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.
  - **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

## 0.32.3

### Patch Changes

- # Release Artifact Lifecycle & Cloudflare Cache Purging Separation

- **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.

- **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

- # Release Artifact Lifecycle & Cloudflare Cache Purging Separation
  - **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.
  - **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.

## 0.32.2

### Patch Changes

- # Migration to Cloudflare CDN & Automated Cache Purging

  ### 1. Cloudflare CDN Update Infrastructure

- **Build Configuration (`buildconfig`)**: Introduced a compile-time build-configuration utility supporting `"cloudflare"` (default) and `"b2-direct"` update modes. Update modes and URLs are fully configurable via env vars (`MUNDUS_UPDATE_MODE`, `MUNDUS_REGISTRY_URL`, `MUNDUS_RELEASES_URL`) and compiler linker flags (`-ldflags`).

- **Registry Client Skip-Auth**: Updated the Go client library (`libs/core/provider/mundus`) to omit authorization headers and bypass B2 authentication checks when accessing addon registries and update metadata over the Cloudflare CDN.

- **Direct Installer Downloads**: Configured the desktop updater (`apps/desktop/updater.go`) to download updates directly via Cloudflare CDN. Automatically resolves and constructs direct download URLs for Windows installers (`MundusSetup.exe`) and Linux packages (`.deb`, `.rpm`, or executables).

  ### 2. CI/CD & Build Tooling

- **ldflags Propagation**: Updated `build-linux.sh` and `build-windows.sh` to inject the configured `MUNDUS_UPDATE_MODE` into the compiled binaries at build time.

- **Dynamic B2 Artifact Uploads**: Refactored the asset publication script (`tools/b2-upload.js`) to dynamically discover and upload all compiled packages, installer executables, and `.sha256` checksums from the desktop build directory. It automatically maps MIME headers and writes the `latest-version.json` release manifest.

  ### 3. Surgical Cache Purging

- **Post-Upload Purge**: Integrated surgical cache purging in `tools/b2-upload.js` using Node's native `fetch` and Cloudflare's REST API. When `MUNDUS_CDN_URL`, `CLOUDFLARE_ZONE_ID`, and `CLOUDFLARE_API_TOKEN` are set, it automatically evicts edge-cached versions of `latest-version.json`, checksums, and package installers to guarantee immediate update availability.

  ### 4. i18n & User Interface

- **Localization**: Localized the update consent modal (`UpdateConsentModal.tsx`) in both English and German using `react-i18next`, eliminating hardcoded strings and correctly notifying users about update checks over the Mundus CDN.

- # Migration to Cloudflare CDN & Automated Cache Purging

  ### 1. Cloudflare CDN Update Infrastructure
  - **Build Configuration (`buildconfig`)**: Introduced a compile-time build-configuration utility supporting `"cloudflare"` (default) and `"b2-direct"` update modes. Update modes and URLs are fully configurable via env vars (`MUNDUS_UPDATE_MODE`, `MUNDUS_REGISTRY_URL`, `MUNDUS_RELEASES_URL`) and compiler linker flags (`-ldflags`).
  - **Registry Client Skip-Auth**: Updated the Go client library (`libs/core/provider/mundus`) to omit authorization headers and bypass B2 authentication checks when accessing addon registries and update metadata over the Cloudflare CDN.
  - **Direct Installer Downloads**: Configured the desktop updater (`apps/desktop/updater.go`) to download updates directly via Cloudflare CDN. Automatically resolves and constructs direct download URLs for Windows installers (`MundusSetup.exe`) and Linux packages (`.deb`, `.rpm`, or executables).

  ### 2. CI/CD & Build Tooling
  - **ldflags Propagation**: Updated `build-linux.sh` and `build-windows.sh` to inject the configured `MUNDUS_UPDATE_MODE` into the compiled binaries at build time.
  - **Dynamic B2 Artifact Uploads**: Refactored the asset publication script (`tools/b2-upload.js`) to dynamically discover and upload all compiled packages, installer executables, and `.sha256` checksums from the desktop build directory. It automatically maps MIME headers and writes the `latest-version.json` release manifest.

  ### 3. Surgical Cache Purging
  - **Post-Upload Purge**: Integrated surgical cache purging in `tools/b2-upload.js` using Node's native `fetch` and Cloudflare's REST API. When `MUNDUS_CDN_URL`, `CLOUDFLARE_ZONE_ID`, and `CLOUDFLARE_API_TOKEN` are set, it automatically evicts edge-cached versions of `latest-version.json`, checksums, and package installers to guarantee immediate update availability.

  ### 4. i18n & User Interface
  - **Localization**: Localized the update consent modal (`UpdateConsentModal.tsx`) in both English and German using `react-i18next`, eliminating hardcoded strings and correctly notifying users about update checks over the Mundus CDN.

## 0.32.1

### Patch Changes

- Upgrade workspace package manager from version 9.0.0 to 11.8.0.

## 0.32.0

### Minor Changes

- Implement language support into the UI frontend. Added a Display Language selector card in Settings -> Appearance, configured `i18next` and `react-i18next` for reactive UI translation, and added a `locale` field to the core configuration store to persist the user's preferred language.

## 0.31.2

### Patch Changes

- Optimize the CI pipeline structure and local Go test targets to significantly reduce wall-clock execution times.

- Integrate `gotestsum` directly into `project.json` test targets for `core`, `cli`, and `desktop-backend` to generate JUnit report XMLs in one pass and avoid running test suites twice.

- Decouple compilation builds (`build-linux` and `build-windows`) from security scanning jobs to enable concurrent execution.

- Restructure the stages in `.gitlab-ci.yml` so that SAST and secret scanning run in parallel with the test and lint stages.

- Implement a dynamic base commit fetch mechanism using shallow clones (`GIT_DEPTH: 1` globally) to eliminate full 400MB checkout overheads on every job.

- Separate the Go compiler cache from the Nx cache to prevent unnecessary cache invalidation.

- Enable `interruptible` and pipeline auto-cancellation on new commits.

- Optimize the CI pipeline structure and local Go test targets to significantly reduce wall-clock execution times.
  - Integrate `gotestsum` directly into `project.json` test targets for `core`, `cli`, and `desktop-backend` to generate JUnit report XMLs in one pass and avoid running test suites twice.
  - Decouple compilation builds (`build-linux` and `build-windows`) from security scanning jobs to enable concurrent execution.
  - Restructure the stages in `.gitlab-ci.yml` so that SAST and secret scanning run in parallel with the test and lint stages.
  - Implement a dynamic base commit fetch mechanism using shallow clones (`GIT_DEPTH: 1` globally) to eliminate full 400MB checkout overheads on every job.
  - Separate the Go compiler cache from the Nx cache to prevent unnecessary cache invalidation.
  - Enable `interruptible` and pipeline auto-cancellation on new commits.

## 0.31.1

### Patch Changes

- Fix Google Drive cloud backup pathing issues.

- Resolve issue where empty cloud prefix causes backups to be uploaded directly to the drive root folder (the UI will now auto-fill the default prefix 'MundusBackups' on blur).

- Update backend to support folder nesting for Google Drive by splitting paths on `/` and resolving/creating folders recursively.

- Remove backend hardcoded default folder fallback to keep it agnostic to UI configurations.

- Fix Google Drive cloud backup pathing issues.

  - Resolve issue where empty cloud prefix causes backups to be uploaded directly to the drive root folder (the UI will now auto-fill the default prefix 'MundusBackups' on blur).
  - Update backend to support folder nesting for Google Drive by splitting paths on `/` and resolving/creating folders recursively.
  - Remove backend hardcoded default folder fallback to keep it agnostic to UI configurations.

## 0.31.0

### Minor Changes

- Implement a static JSON registry repository on Backblaze B2 to house addons (like mundus-profiler), adding a Node publishing tool, refactoring the Go Mundus provider backend to fetch over HTTP, and supporting cross-provider dependencies.

- Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

  ### Architectural & CI/CD Changes

- **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.

- **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.

- **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.

- Add background queue status tracking for addon upgrades, display provider badges, and refine changelog URL parsing.
  - Support `Upgrading` and `Queued` badge and action button states in the addon list when download/reinstall tasks are running.
  - Add reusable `ProviderBadge` to display the addon provider (e.g. `Mundus`, `ESOUI`) in the card and details views.
  - Restrict external changelog links from being displayed for private bucket providers.
  - Improve changelog parser to support changesets-formatted markdown and fallback versions cleanly.

- Decouple Elder Scrolls Online addons (`mundus-profiler`) and addon publishing tools (`publish-addons.js`, `build-addon-zips.go`, `sync-addon-versions.js`) from the core application monorepo into a dedicated `mundus-addons` monorepo.

  ### Architectural & CI/CD Changes
  - **Standalone Addon Workspace**: Moved `apps/mundus-profiler` and associated publishing tooling to the dedicated `mundus-addons` repository, enabling independent SemVer versioning and streamlined release cycles for game plugins without triggering desktop application releases.
  - **CI Pipeline Optimization**: Stripped addon packaging jobs (`build-addons`), addon artifact passing, and tag filters (`--projects=tag:type:addon`) from `.gitlab-ci.yml`, significantly simplifying and accelerating the core Go/Wails build pipeline.
  - **Remote Registry Consumption**: Confirmed `MundusProvider` dynamically resolves and consumes addon manifests and archives exclusively over HTTP from the remote Backblaze B2 static registry, completely removing reliance on local workspace files or embedded addon bundles.

### Patch Changes

- Add background queue status tracking for addon upgrades, display provider badges, and refine changelog URL parsing.

- Support `Upgrading` and `Queued` badge and action button states in the addon list when download/reinstall tasks are running.

- Add reusable `ProviderBadge` to display the addon provider (e.g. `Mundus`, `ESOUI`) in the card and details views.

- Restrict external changelog links from being displayed for private bucket providers.

- Improve changelog parser to support changesets-formatted markdown and fallback versions cleanly.

- Update UI and provider tests to refer to the `mundus-profiler` ID instead of `profiler`.

- Cache remote addon version manifests in `MundusProvider` to eliminate redundant Backblaze B2 HTTP requests when querying detailed addon information.

## 0.30.5

### Patch Changes

- Fix parsing of ESOUI changelogs by supporting flexible date formats (including spaces, slashes, dots, and English named months) and expanded version header styles (such as whole numbers with prefixes, new prefix keywords like build/patch/revision, and space-separated release suffixes like alpha/beta/rc).

## 0.30.4

### Patch Changes

- Fix Google OAuth

- Fully utilize Nx across the monorepo, fix release notes change detection, fix OAuth credentials injection, and resolve CI build/test stability issues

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

- Fully utilize Nx across the monorepo, fix release notes change detection, fix OAuth credentials injection, and resolve CI build/test stability issues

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

- Google Auth Fix

  ## Fixes

- The application now correctly gets the Google Drive Client ID and Client Secret from environment variables.

  ## Claen Up

- Removed unneeded local files

- Google Auth Fix

  ## Fixes
  - The application now correctly gets the Google Drive Client ID and Client Secret from environment variables.

  ## Claen Up
  - Removed unneeded local files

## 0.30.2

### Patch Changes

- Add optional integration with the Ubuntu/Gnome notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.

- Add optional integration with the Windows notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.

## 0.30.1

### Patch Changes

- Add 'Recently Installed' sort option for addons, tracking the local installation timestamp. Also ensure that metadata updates preserve this field, populating it from directory modification times (or current timestamp as fallback) if not already set.

- Fix changelog parsing for markdown-formatted headers (e.g. ## v1.0.0) so versions are correctly identified and presented in the dropdown.

## 0.30.0

### Minor Changes

- ### Minor Changes

- **Backend**: Exposed a list of available addon providers (ESOUI, Mundus) to the UI. Repurposed `active_backend` configuration as the default provider backend (defaulting to ESOUI). Refactored `AddonProvider`, `AddonManager`, and `CatalogCache` signatures to accept a strongly-typed `domain.ProviderInfo` object instead of a raw provider ID string.

- **Frontend**: Added a provider selector dropdown to the "Browse Addons" page. The selected provider updates the categories and search/catalog queries dynamically, allowing the user to search either ESOUI or internal Mundus catalogs specifically. Updated frontend state and components (e.g. `addonStore.ts` and `DependencyConfirmModal.tsx`) to pass the new `domain.ProviderInfo` objects.

## 0.29.2

### Patch Changes

- Fix the `"invalid ESOUI URL or ID"` error when downloading or updating internal addons with provider-prefixed IDs (like `mundus:profiler`) by centralizing and generalizing the ID extraction logic.

- ### Patch Changes

- **Backend**: Added a `ProviderName` field to addon metadata to track the origin of the addon (e.g. "esoui", "mundus").

- **Frontend**: Updated `AddonDetailsModal` and `AddonCard` to conditionally render external ESOUI links only when the addon is provided by ESOUI. This prevents broken links and confusing UI for internal addons like `mundus:profiler`.

## 0.29.1

### Patch Changes

- Deduplicate and clean up release notes generation for GitLab releases. The release notes extraction script (`tools/extract-release-notes.js`) now aggregates changes by category (Major/Minor/Patch) and deduplicates identical entries across workspace packages, preventing duplicate notes from being published when multiple packages are version-bumped together.

## 0.29.0

### Minor Changes

- Add the ability to enable and disable addons directly from the Impact Analysis screen.

  Key changes:

- Created a reusable `ToggleSwitch` component in `UIComponents` and refactored the inline toggle switch in `AddonCard` to use it.

- Replaced the static "Yes" / "No" text in the "Enabled" column of the Impact Analysis addon table with the interactive `ToggleSwitch`.

- Enabled clicking on an addon row in the Impact Analysis screen to open the `AddonDetailsModal` for that addon, while using `e.stopPropagation()` in the toggle switch's callback to prevent launching the modal when toggling.

- Added unit tests for the new `ToggleSwitch` component in `UIComponents.test.tsx`.

- Add the ability to enable and disable addons directly from the Impact Analysis screen.

  Key changes:
  - Created a reusable `ToggleSwitch` component in `UIComponents` and refactored the inline toggle switch in `AddonCard` to use it.
  - Replaced the static "Yes" / "No" text in the "Enabled" column of the Impact Analysis addon table with the interactive `ToggleSwitch`.
  - Enabled clicking on an addon row in the Impact Analysis screen to open the `AddonDetailsModal` for that addon, while using `e.stopPropagation()` in the toggle switch's callback to prevent launching the modal when toggling.
  - Added unit tests for the new `ToggleSwitch` component in `UIComponents.test.tsx`.

## 0.28.5

### Patch Changes

- Add lazy description fetching to `AddonCard` to ensure descriptions are displayed.
  Previously, the catalog filelist (`filelist.json`) omitted descriptions for size optimization, and addons installed prior to backend caching updates stored blank descriptions in `mundus.json`.
  To fix this, `AddonCard` now detects when the description is empty and triggers `GetAddonDetails` to retrieve and cache the description, formatting it as a clean two-line summary.

## 0.28.4

### Patch Changes

- Add category dropdown search, resolve category names on backend, and redesign Downloads page into a browse-first Browse Addons page:

- Expose `GetCategories()` on provider and manager interface.

- Implement fetching and caching `/categorylist.json` in ESOUI client.

- Map category IDs to titles on the backend, including conflict addon categories.

- Dynamically resolve category IDs to titles when loading installed addons in `ListInstalled()`.

- Expose `GetCategories()` in desktop app backend.

- Expose new `BrowseAddons(category string)` endpoint in desktop app backend to retrieve the full addon catalog by category.

- Redesign the frontend downloads view into `BrowseView.tsx` with:

- Browse-first Empty/Landing state.

- Interactive category pills quick-filters.

- Infinite scroll client-side pagination using `IntersectionObserver`.

- Sort dropdown options (Recently Updated, Name A-Z, Z-A, Author).

- Collapsible direct install URL/ID input container.

- Update Sidebar navigation to reference Browse and change the icon to Compass.

- Cleanly rename the frontend route from `downloads` to `browse`.

- Point EmptyState instructions on InstalledView to the Browse tab.

- - Fix description parsing for addons where the description is missing in `filelist.json` by fetching the full details metadata when opening the AddonDetailsModal.

- Added `enableAutocomplete` prop to `AutocompleteSearch` and disabled it in `BrowseView`.

- Add category dropdown search, resolve category names on backend, and redesign Downloads page into a browse-first Browse Addons page:
  - Expose `GetCategories()` on provider and manager interface.
  - Implement fetching and caching `/categorylist.json` in ESOUI client.
  - Map category IDs to titles on the backend, including conflict addon categories.
  - Dynamically resolve category IDs to titles when loading installed addons in `ListInstalled()`.
  - Expose `GetCategories()` in desktop app backend.
  - Expose new `BrowseAddons(category string)` endpoint in desktop app backend to retrieve the full addon catalog by category.
  - Redesign the frontend downloads view into `BrowseView.tsx` with:
    - Browse-first Empty/Landing state.
    - Interactive category pills quick-filters.
    - Infinite scroll client-side pagination using `IntersectionObserver`.
    - Sort dropdown options (Recently Updated, Name A-Z, Z-A, Author).
    - Collapsible direct install URL/ID input container.
  - Update Sidebar navigation to reference Browse and change the icon to Compass.
  - Cleanly rename the frontend route from `downloads` to `browse`.
  - Point EmptyState instructions on InstalledView to the Browse tab.

- - Fix description parsing for addons where the description is missing in `filelist.json` by fetching the full details metadata when opening the AddonDetailsModal.
  - Added `enableAutocomplete` prop to `AutocompleteSearch` and disabled it in `BrowseView`.

## 0.28.3

### Patch Changes

- General improvements from Issue 47:

- Token-based substring matching for catalog search to allow multi-word fuzzy searches (e.g. searching "lib map" matches "LibMapPing").

- Enhanced bundled dependency resolution in zip extraction to support Windows path separators and nested wrapper directories.

- Visual loading and dimming state for the AddonCard during enable/disable toggle actions.

- Automatically skip the dependency confirmation modal if all resolved dependencies are already installed.

- Clicking the active sidebar navigation item now smoothly scrolls the main view back to the top.

- General improvements from Issue 47:
  - Token-based substring matching for catalog search to allow multi-word fuzzy searches (e.g. searching "lib map" matches "LibMapPing").
  - Enhanced bundled dependency resolution in zip extraction to support Windows path separators and nested wrapper directories.
  - Visual loading and dimming state for the AddonCard during enable/disable toggle actions.
  - Automatically skip the dependency confirmation modal if all resolved dependencies are already installed.
  - Clicking the active sidebar navigation item now smoothly scrolls the main view back to the top.

## 0.28.2

### Patch Changes

- Missing Addon Install UI enhancements

  ## Changes

  ### Desktop Frontend

- Centralized dependency resolution modal state and actions in `addonStore`.

- Replaced the inline dependency resolver widget with the shared global `DependencyConfirmModal` rendered at `App` level.

- Enhanced `DependencyConfirmModal` to support single-dependency and bulk-dependency resolution, as well as search functionality within the modal itself (using the keyword-based `SearchAddons` API for full catalog search).

- Unified the "Resolve Missing Dependencies" flow in `InstalledView` into the shared modal component.

- Fixed the `AutocompleteSearch` library suggestion format to disable the query prefix tagging system when `showSyntaxes` is set to `false`.

- Simplified `DownloadsView` to delegate install dependency flow to the store.

- Conditionally rendered modal actions ("Install Only" / "Install with Dependencies" vs "Confirm & Install") depending on whether the flow is a parent addon installation or standalone library resolution.

- Enabled manual URL or ID submission inside the dependency resolution search block via `AddonUrlInput`.

- Added instant matching/resolution for local installed addons within the dependency search handler, preventing premature warning messages when selecting already installed libraries.

- Fixed `AutocompleteSearch` inside `DependencyConfirmModal` by passing an empty array to the `installed` prop to hide local/misleading suggestions in the manual search block.

- Fixed nested HTML form elements inside `DependencyConfirmModal` by wrapping the autocomplete search in its own form sibling to `AddonUrlInput` (using `div` as the outer container), preventing buggy page reloads/app resets when clicking the "Link" button.

- Highlighted uninstalled dependencies in red with a `(Missing)` label in the `Depends On` list under `AddonCard`.

- Fixed the per-card missing dependency list in `InstalledView` to use the normalization-aware `isDependencySatisfied()` helper.

- Missing Addon Install UI enhancements

  ## Changes

  ### Desktop Frontend
  - Centralized dependency resolution modal state and actions in `addonStore`.
  - Replaced the inline dependency resolver widget with the shared global `DependencyConfirmModal` rendered at `App` level.
  - Enhanced `DependencyConfirmModal` to support single-dependency and bulk-dependency resolution, as well as search functionality within the modal itself (using the keyword-based `SearchAddons` API for full catalog search).
  - Unified the "Resolve Missing Dependencies" flow in `InstalledView` into the shared modal component.
  - Fixed the `AutocompleteSearch` library suggestion format to disable the query prefix tagging system when `showSyntaxes` is set to `false`.
  - Simplified `DownloadsView` to delegate install dependency flow to the store.
  - Conditionally rendered modal actions ("Install Only" / "Install with Dependencies" vs "Confirm & Install") depending on whether the flow is a parent addon installation or standalone library resolution.
  - Enabled manual URL or ID submission inside the dependency resolution search block via `AddonUrlInput`.
  - Added instant matching/resolution for local installed addons within the dependency search handler, preventing premature warning messages when selecting already installed libraries.
  - Fixed `AutocompleteSearch` inside `DependencyConfirmModal` by passing an empty array to the `installed` prop to hide local/misleading suggestions in the manual search block.
  - Fixed nested HTML form elements inside `DependencyConfirmModal` by wrapping the autocomplete search in its own form sibling to `AddonUrlInput` (using `div` as the outer container), preventing buggy page reloads/app resets when clicking the "Link" button.
  - Highlighted uninstalled dependencies in red with a `(Missing)` label in the `Depends On` list under `AddonCard`.
  - Fixed the per-card missing dependency list in `InstalledView` to use the normalization-aware `isDependencySatisfied()` helper.

## 0.28.1

### Patch Changes

- API Contract & Queuing enhancements

  ## Changes

  ### Core Library (Queue)

- Added task types for Remove, Reinstall, ImportAddons, Backup, and Profile operations.

  ### Desktop Backend

- Replaced synchronous methods (InstallAddon, InstallFromURL, RemoveAddon, RemoveAddons, ReinstallAddon, CreateBackup, RestoreBackup, DeleteBackup, SaveProfile, ApplyProfile, DeleteProfile) with queued asynchronous alternatives.

- Removed deprecated AutoLinkUnmanaged method.

- Updated minion import process to use addon manager directly instead of synchronous app method.

  ### Desktop Frontend

- Updated `addonStore`, `backupStore`, and `profileStore` to route mutating operations through the background queue.

- Added queue-task-finished listener to `backupStore` and `profileStore` to automatically refresh list views upon operation completion.

- Preserved card-level loading spinners and page loading states by setting and clearing `isInstalling` and `isOperating` / `loading` states dynamically relative to queue lifecycles.

- Refactored 17 untyped `(window as any).go` and `(window as any).runtime` calls across `addonStore`, `App.tsx`, `AboutView.tsx`, `GeneralSettings.tsx`, and `AddonDetailsModal.tsx` to use typed Wails-generated TS bindings, securing type safety for IPC calls.

- Removed redundant `isLoading: true` blocking page loaders on frontend actions (`updateAll`, `ignoreUpdate`, `setAddonEnabled`) to match the non-blocking background queue behavior.

- API Contract & Queuing enhancements

  ## Changes

  ### Core Library (Queue)
  - Added task types for Remove, Reinstall, ImportAddons, Backup, and Profile operations.

  ### Desktop Backend
  - Replaced synchronous methods (InstallAddon, InstallFromURL, RemoveAddon, RemoveAddons, ReinstallAddon, CreateBackup, RestoreBackup, DeleteBackup, SaveProfile, ApplyProfile, DeleteProfile) with queued asynchronous alternatives.
  - Removed deprecated AutoLinkUnmanaged method.
  - Updated minion import process to use addon manager directly instead of synchronous app method.

  ### Desktop Frontend
  - Updated `addonStore`, `backupStore`, and `profileStore` to route mutating operations through the background queue.
  - Added queue-task-finished listener to `backupStore` and `profileStore` to automatically refresh list views upon operation completion.
  - Preserved card-level loading spinners and page loading states by setting and clearing `isInstalling` and `isOperating` / `loading` states dynamically relative to queue lifecycles.
  - Refactored 17 untyped `(window as any).go` and `(window as any).runtime` calls across `addonStore`, `App.tsx`, `AboutView.tsx`, `GeneralSettings.tsx`, and `AddonDetailsModal.tsx` to use typed Wails-generated TS bindings, securing type safety for IPC calls.
  - Removed redundant `isLoading: true` blocking page loaders on frontend actions (`updateAll`, `ignoreUpdate`, `setAddonEnabled`) to match the non-blocking background queue behavior.

## 0.28.0

### Minor Changes

- Decouple Native Titlebar Styling

  ## Changes

  ### Window Chrome

- Updated the Go desktop application to apply native dark/light titlebar styling based on base theme configurations rather than custom theme IDs, preventing Go from needing to be aware of custom frontend theme names.

- Implement Custom Theme Engine & Midnight Theme

  ## Changes

  ### Theme Engine

- Created a dynamic `ThemeEngine` in the React frontend to allow injection of theme color variables.

- Added a new "Midnight" dark theme option in the settings.

- Refactored the theme engine registry to store configurations as a flat array, eliminating key-ID duplication.

- Decoupled the backend by resolving theme selections to a base OS theme ('dark' or 'light') before sending window styling updates.

- Implement Custom Theme Engine & Midnight Theme

  ## Changes

  ### Theme Engine
  - Created a dynamic `ThemeEngine` in the React frontend to allow injection of theme color variables.
  - Added a new "Midnight" dark theme option in the settings.
  - Refactored the theme engine registry to store configurations as a flat array, eliminating key-ID duplication.
  - Decoupled the backend by resolving theme selections to a base OS theme ('dark' or 'light') before sending window styling updates.

### Patch Changes

- Release Change Log

  ## Changes

  ### Release Notes

- Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.

- Release Change Log

  ## Changes

  ### Release Notes
  - Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.

## 0.26.6

### Patch Changes

- Extend unit test coverage across the Go backend (including ESOUI client, addon manager, store candidate scans, profiles, and backup backends) and the React frontend (including UI components, changelog parsing, and state stores) to push total project coverage past 80%. Add detailed comments to document complex business logic in both backend and frontend stores.

## 0.26.4

### Patch Changes

- Fix changelog parser to correctly recognize common ESOUI version and date headers: dash-prefixed, dash-wrapped, keyword-prefixed, compound range version formats, and parenthesized build numbers.

- Fixed: Resolved dependency lookup failure when clicking an installed addon like HodorReflexes from the dependency list.

- Improved dependency matching logic in `AddonCard` to look up installed addons by folder name, manifest name, metadata name, or ID case-insensitively.

- Passed the complete `installedAddon` object to the active details state so that it correctly preserves local installation path details.

- Fixed: Resolved dependency lookup failure when clicking an installed addon like HodorReflexes from the dependency list.
  - Improved dependency matching logic in `AddonCard` to look up installed addons by folder name, manifest name, metadata name, or ID case-insensitively.
  - Passed the complete `installedAddon` object to the active details state so that it correctly preserves local installation path details.

## 0.26.2

### Patch Changes

- Added: Support for opening the AddonDetailsModal by clicking on addon cards inside the Downloads catalog search results.

- Destructured `setActiveAddonDetails` in `DownloadsView` from `useAddonStore`.

- Passed the `onClick` handler to the `AddonCard` component inside `DownloadsView`.

- Added: Support for opening the AddonDetailsModal by clicking on addon cards inside the Downloads catalog search results.
  - Destructured `setActiveAddonDetails` in `DownloadsView` from `useAddonStore`.
  - Passed the `onClick` handler to the `AddonCard` component inside `DownloadsView`.

## 0.26.0

### Minor Changes

- Update "Missing Dependencies" section styling to a 25% transparent red background and white text for better visibility.

## 0.25.0

### Minor Changes

- Enhanced dependency handling for Mundus ESO Addon Manager:

- Fixed backend dependency detection in `store.go` to distinguish between top-level installed addon folders and nested/bundled subfolders. Satisfied top-level dependencies are now retained in the metadata instead of being completely filtered out, which fixes the broken dependency graph relationships.

- Implemented `GetAddonDetails` in the backend (`manager.go` and `app.go`) to download addon zip archives and extract/parse manifest files directly in memory without extracting them to disk.

- Created `DependencyConfirmModal` React component using HeadlessUI to display missing and satisfied dependencies before installing.

- Integrated the dependency check and confirmation dialog flow into both catalog search result installations and direct URL/ID installations in `DownloadsView.tsx`.

- Enhanced dependency handling for Mundus ESO Addon Manager:
  - Fixed backend dependency detection in `store.go` to distinguish between top-level installed addon folders and nested/bundled subfolders. Satisfied top-level dependencies are now retained in the metadata instead of being completely filtered out, which fixes the broken dependency graph relationships.
  - Implemented `GetAddonDetails` in the backend (`manager.go` and `app.go`) to download addon zip archives and extract/parse manifest files directly in memory without extracting them to disk.
  - Created `DependencyConfirmModal` React component using HeadlessUI to display missing and satisfied dependencies before installing.
  - Integrated the dependency check and confirmation dialog flow into both catalog search result installations and direct URL/ID installations in `DownloadsView.tsx`.

### Patch Changes

- Added clickable dependency lists in the UI:

- Converted "Depends On" and "Required By" addon lists within the `AddonCard` dependency visualization into interactive, clickable buttons.

- Clicking a dependency resolves it: if it is already installed, it instantly opens the `AddonDetailsModal`. If it is not installed, it queries the ESOUI catalog to resolve the ID, fetches the details, and shows them inside the `AddonDetailsModal`, using `toast.promise` to provide smooth loading and error states.

  Fixed external links in Addon Details Modal:

- Corrected the construction of `url` and `changelog_url` in the ESOUI provider backend (`models.go`) to prevent malformed URLs (e.g. `.htmll#changelog`).

- Added frontend fallback URLs in `AddonDetailsModal` and `AddonCard` for older/unmanaged addon metadata where backend links might not be present.

- Updated `ReactMarkdown` link rendering to intercept and open external links using Wails' `openBrowserURL` instead of having them do nothing inside the embedded webview.

- Added an "Update Metadata" option to the My Addons page hamburger menu:

- Integrated a new backend `TypeUpdateMetadata` task into the task queue manager.

- Implemented `UpdateAllMetadata(ctx, progress)` in the manager to run via the background queue, enabling cancellation and logging of progress.

- Exposed `QueueUpdateMetadata` to trigger the background task from the Wails frontend.

- Added frontend store action `updateAllMetadata` to queue the task.

- Added an "Update Metadata" menu item in `InstalledView`'s action dropdown that queues the metadata task and displays success/error feedback.

- Added a system-wide Catalog Cache wrapper around the addon provider backend.

- Introduced `GetCatalog()` method to the `AddonProvider` interface.

- Implemented `GetCatalog()` on all provider implementations (ESOUI, Mundus, Composite).

- Created a generic `CatalogCache` decorator provider that caches the full catalog in memory based on a configurable TTL.

- Added a `catalog_cache_ttl` configuration parameter (defaulting to 1 hour/3600 seconds) in `store.Config`.

- Wrapped the composite provider with `CatalogCache` in the desktop application initialization in `app.go`.

- Added clickable dependency lists in the UI:
  - Converted "Depends On" and "Required By" addon lists within the `AddonCard` dependency visualization into interactive, clickable buttons.
  - Clicking a dependency resolves it: if it is already installed, it instantly opens the `AddonDetailsModal`. If it is not installed, it queries the ESOUI catalog to resolve the ID, fetches the details, and shows them inside the `AddonDetailsModal`, using `toast.promise` to provide smooth loading and error states.

  Fixed external links in Addon Details Modal:
  - Corrected the construction of `url` and `changelog_url` in the ESOUI provider backend (`models.go`) to prevent malformed URLs (e.g. `.htmll#changelog`).
  - Added frontend fallback URLs in `AddonDetailsModal` and `AddonCard` for older/unmanaged addon metadata where backend links might not be present.
  - Updated `ReactMarkdown` link rendering to intercept and open external links using Wails' `openBrowserURL` instead of having them do nothing inside the embedded webview.

- Added an "Update Metadata" option to the My Addons page hamburger menu:
  - Integrated a new backend `TypeUpdateMetadata` task into the task queue manager.
  - Implemented `UpdateAllMetadata(ctx, progress)` in the manager to run via the background queue, enabling cancellation and logging of progress.
  - Exposed `QueueUpdateMetadata` to trigger the background task from the Wails frontend.
  - Added frontend store action `updateAllMetadata` to queue the task.
  - Added an "Update Metadata" menu item in `InstalledView`'s action dropdown that queues the metadata task and displays success/error feedback.

## 0.23.28

### Patch Changes

- UI Enhancements

  ## Changes

- The ExternalLink to open the providers Addon page is now shown as `View on ESOUI` in the AddonDetails.

- The mod [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) has been added to [libs/core/go.mod](./libs/core/go.mod).

- The API URLs used by the ESOUI provider are no longer hardcoded in multiple places.

- The URLs the UI uses to direct the user to the addon main and change log pages are no longer hardcoded and instead come from the backend.

  ## Removals

- Removed the redundent `Last Updated...` field in the AddonDetails since its already in the header section.

- Removed the [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) mod from the [lib/core/go.mod](./lib/core/go.mod) file as its not required in core.

- UI Enhancements

  ## Changes
  - The ExternalLink to open the providers Addon page is now shown as `View on ESOUI` in the AddonDetails.
  - The mod [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) has been added to [libs/core/go.mod](./libs/core/go.mod).
  - The API URLs used by the ESOUI provider are no longer hardcoded in multiple places.
  - The URLs the UI uses to direct the user to the addon main and change log pages are no longer hardcoded and instead come from the backend.

  ## Removals
  - Removed the redundent `Last Updated...` field in the AddonDetails since its already in the header section.
  - Removed the [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) mod from the [lib/core/go.mod](./lib/core/go.mod) file as its not required in core.

## 0.23.27

### Patch Changes

- Fix release tag and embedded binary version being out of sync.

  The `release` CI job was running `pnpm changeset version` on top of the
  `package.json` artifact already bumped by `determine-version`, causing a
  second version increment (e.g. `0.23.24 → 0.23.25`) while the binaries
  were built with the first bump (`0.23.24`). This caused the About view to
  display the wrong version and broke auto-update, which compared the
  embedded binary version against the release tag and always found a
  mismatch.

  The release job now pins `COMMIT_VERSION` and `FINAL_APP_VERSION` to the
  `APP_VERSION` dotenv injected by `determine-version` — the version the
  binaries were actually built with — so the tag, the About view, and the
  update checker all agree.

## 0.23.25

### Patch Changes

- Fix binaries shipping one version behind the release tag. The CI build jobs
  silently fell back to the pre-bump `package.json` version whenever the
  `determine-version` dotenv artifact was missing. Builds now resolve the
  effective release version via `tools/resolve-version.sh`, which applies any
  pending changesets (without mutating the working tree) so the embedded
  `wails.json` `productVersion` matches the version the release job tags.

## 0.23.23

### Patch Changes

- Fix the desktop binary embedding a stale application version. The Nx `build`
  target for `apps/desktop` overrode its `inputs` with a `.go`-only set, so a
  version bump that only touched `wails.json` did not invalidate the Nx cache.
  The cached binary kept the old embedded `wails.json`, so `GetVersion()` (used
  by both the About view and the app update-detection comparison) and the Windows
  file-details resource reported the previous version.

- Add `wails.json`, `build/windows/info.json`, and the `APP_VERSION` env var to
  the desktop `build` Nx `inputs` so a version change busts the cache.

- Export `APP_VERSION` in `build-linux.sh`/`build-windows.sh` so local builds
  also invalidate the cache.

- Sync the CLI `versioninfo.json` `FixedFileInfo` (not just `StringFileInfo`)
  in CI, and correct the stale committed `FixedFileInfo` patch number, so the
  Windows binary "File version" details match the release version.

## 0.23.21

### Patch Changes

- Fix CI pipeline build jobs not inheriting the correct version from `determine-version`, causing binaries to be baked with the previous version number.

## 0.23.19

### Patch Changes

- Fix CI release pipeline

## 0.23.17

### Patch Changes

- Final Versioning Fix

## 0.23.15

### Patch Changes

- Binary Versioning Fix

  ## Fixes

- Target the Workspace: I have updated all the version queries to explicitly read from apps/desktop/package.json instead of the root.

- Nuke the Cache: I added NX_SKIP_NX_CACHE: "true" to your build jobs. This guarantees that when Wails compiles the Go binary and triggers your frontend build, Nx won't sneakily serve up a cached UI bundle that still has the old version hardcoded into it.

## 0.23.13

### Patch Changes

- Fixed Versioning

  ## Fixes

- Version Synchronization: I added a custom Node.js script into the determine-version job that explicitly injects the newly calculated APP_VERSION into wails.json, apps/cli/versioninfo.json, and apps/desktop/frontend/package.json.

- Artifact Chaining: I updated the artifacts:paths in determine-version to include these modified configuration files, ensuring that the build jobs receive the new versions before they begin the compilation process.

- Dependency Gating: I added needs: - job: determine-version to the build jobs, forcing them to wait for the version bump and config sync to finish before starting their work, preventing race conditions.

- Release Loop Prevention: I updated the release job to include the same sync logic, ensuring that when the CI bot commits the version bump back to the repository, those non-JS files are also correctly updated and committed, preventing future desyncs.

## 0.23.11

### Patch Changes

- Fixed Versioning

  ## Changes

- The last updated date is now presented in the header of the AddonDetailsModal slide out panel

- The `Tasks` card in the sidebar is now expanded by default

  ## Fixes

- Fixed issue in build pipeline causing the releases to get incorrectly versioned

## 0.23.9

### Patch Changes

- Add security scanning stage to CI pipeline

  ## New Features

  Introduces a dedicated `security` stage to the GitLab CI pipeline that runs on all merge requests and pushes to `main`. All tools are open-source and free-tier compatible — no GitLab managed templates are used.

- **sast**: static analysis via `gosec` (Go) and `semgrep` (TypeScript/React)

- **dependency-scanning**: vulnerability checks via `govulncheck` (Go) and `pnpm audit` (Node)

- **secret-detection**: leaked credential scanning across git history via `gitleaks`

- **license-check**: dependency license validation via `go-licenses` (Go) and `license-checker` (Node)

- **binary-scanning**: post-build OSV scan against lockfiles and compiled Go binaries via `osv-scanner`

- Resolved frontend and windows build failures

  ## Fixes

- frontend: replaced removed `Gitlab` icon from `lucide-react` with `SiGitlab`
  from `@icons-pack/react-simple-icons`. Lucide removed all brand icons
  in v1.0+, which was causing Rollup to fail during the frontend build.

- backend: added missing `goversioninfo` dependency to `go.mod` to resolve
  the Windows resource generation failure during the Docker build.

- Fixed Binary Scanner

  ## Fixes

- The `binary-scanning` job now scans the correct package lock and binary files.

## 0.23.7

### Patch Changes

- Added Last Updated Version

  ## New Features

- The UI will now show the last date an Addon was updated in the main AddonCards and AddonDetails screens

## 0.23.6

### Patch Changes

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  ## Added

- **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.

- **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.

- **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.

- **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.

- **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

  ## Fixed

- **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed

## 0.23.5

### Patch Changes

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

- **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.

- **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.

- **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.

- **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.

- **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

## 0.23.4

### Patch Changes

- Fixed Tests Command

## 0.23.3

### Patch Changes

- Added Automatic Test Plan Publishing

## 0.23.2

### Patch Changes

- Testing release pipeline

## 0.23.1

### Patch Changes

- Fixed Build Flow

## 0.23.0

### Minor Changes

- ### ✨ Feature: Migrated Release Pipeline to Changesets

  We have completely overhauled our release notes and versioning pipeline, migrating away from `semantic-release` to **Changesets**.

  **Why the change?**
  Previously, our release notes were automatically generated directly from developer commit messages. While this provided technical accuracy, it resulted in "ugly", jargon-heavy changelogs that failed to tell the story of what a feature actually accomplishes for the end-user.

  By migrating to Changesets, we have decoupled our git commit history from our release notes. Developers are now prompted to write human-readable, detailed summaries (like this one!) whenever a feature is completed, which are then compiled into the final `CHANGELOG.md`.

  **Pipeline Improvements:**

- Refactored `.gitlab-ci.yml` to support a two-stage release flow: consuming changesets via an automated Version Bump, and then publishing the release natively with the GitLab CLI.

- Rewrote the B2 binary upload script (`tools/b2-upload.js`) to operate independently of semantic-release plugins.

- Implemented a Husky `pre-push` hook that explicitly requires developers to document their changes with a changeset before pushing code to the remote repository.

  ### 🐛 Bug Fix: Universal Search `is:lib` Helper

- Fixed an issue where the `is:lib` (and `is:dependency`) universal search filter was failing to trigger due to trailing whitespaces in the search input query.

- Added the `is:lib` syntax to the `AutocompleteSearch` dropdown and the Advanced Search help popover so users are aware of the filter's existence.

  ### 🐛 Bug Fix: Manual ESOUI URL Extraction

- Resolved an issue in the Linking Wizard that caused manual installations to fail with the error: _"Could not find addon ID in the URL."_

- The wizard now uses robust regex extraction logic, allowing you to manually link or install addons using standard ESOUI URLs (containing `infoXXXX`), ID-parameterized URLs (`id=XXXX`), or just the raw numerical ID.

### Patch Changes

- ### 🐛 Bug Fix: Ampere Build Support

- ### 🐛 Bug Fix: Ampere golang Build Stability issue

## 0.22.0 (2026-06-22)

### General

- Merge branch '21-parallel-builds' into 'main' ([1781450](https://gitlab.com/bherville/mundus/commit/1781450))

- feat(ci): restore parallel linux and windows builds ([715a32a](https://gitlab.com/bherville/mundus/commit/715a32a))

## 0.21.0 (2026-06-22)

### General

- Merge branch '28-enhance-logging' into 'main' ([b919d81](https://gitlab.com/bherville/mundus/commit/b919d81)), closes [#28](https://gitlab.com/bherville/mundus/issues/28)

- feat: implement comprehensive logging across core packages ([bedb6b7](https://gitlab.com/bherville/mundus/commit/bedb6b7))

- feat: migrate configuration to Viper, unify storage to AppData, and add auto-migration ([28a1943](https://gitlab.com/bherville/mundus/commit/28a1943))

## 0.20.0 (2026-06-22)

### General

- Merge branch '22-addon-dependency-tracking' into 'main' ([e1af883](https://gitlab.com/bherville/mundus/commit/e1af883))

- Merge branch 'main' into 22-addon-dependency-tracking ([fc3c2f8](https://gitlab.com/bherville/mundus/commit/fc3c2f8))

- fix: allow empty depends query to show all dependencies ([a7314f1](https://gitlab.com/bherville/mundus/commit/a7314f1))

- fix: handle falsy dependencies in render loop ([36eb94a](https://gitlab.com/bherville/mundus/commit/36eb94a))

- fix: handle falsy dependencies to prevent UI crash ([86ccf60](https://gitlab.com/bherville/mundus/commit/86ccf60))

- fix: make info icon clickable popover ([2849812](https://gitlab.com/bherville/mundus/commit/2849812))

- fix: parse manifest for dependencies on managed addons ([b8eb2c0](https://gitlab.com/bherville/mundus/commit/b8eb2c0))

- fix: remove leftover ErrorBoundary wrapper from InstalledView ([11a2ea8](https://gitlab.com/bherville/mundus/commit/11a2ea8))

- fix: resolve React hooks ordering violation in AdvancedSettings ([1916d57](https://gitlab.com/bherville/mundus/commit/1916d57))

- fix: resolve React hooks ordering violation in InstalledView ([5cb66af](https://gitlab.com/bherville/mundus/commit/5cb66af)), closes [#310](https://gitlab.com/bherville/mundus/issues/310)

- fix: use OnBeforeClose instead of OnShutdown to accurately capture window bounds ([462c079](https://gitlab.com/bherville/mundus/commit/462c079))

- feat: add is:library search filter ([b05a5eb](https://gitlab.com/bherville/mundus/commit/b05a5eb))

- feat: add missing dependency exporter and preserve window state ([98f0a1e](https://gitlab.com/bherville/mundus/commit/98f0a1e))

- feat: bulk auto-install missing dependencies ([1f03410](https://gitlab.com/bherville/mundus/commit/1f03410))

- feat: bypass strict search filter in autolink by fuzzy matching against cached list ([fedb3ad](https://gitlab.com/bherville/mundus/commit/fedb3ad))

- feat: make dependencies section collapsible ([a6fcee1](https://gitlab.com/bherville/mundus/commit/a6fcee1))

- feat: make required by section collapsible ([bebdf5b](https://gitlab.com/bherville/mundus/commit/bebdf5b))

- feat(dependency-tracking): implement addon dependency tracking and universal autocomplete ([47dd625](https://gitlab.com/bherville/mundus/commit/47dd625))

- feat(ui): move Resolve Missing Dependencies to primary header actions ([42f6958](https://gitlab.com/bherville/mundus/commit/42f6958))

- feat(ui): move wizard export to footer dropdown ([dad312e](https://gitlab.com/bherville/mundus/commit/dad312e))

- feat(ui): repurpose unmanaged wizard to support missing dependencies ([4cadd6f](https://gitlab.com/bherville/mundus/commit/4cadd6f))

- chore: add ESLint configuration for React Hooks ([9babff5](https://gitlab.com/bherville/mundus/commit/9babff5))

- Merge branch '23-fix-profiller-load-times' into 'main' ([ed08b66](https://gitlab.com/bherville/mundus/commit/ed08b66)), closes [#23](https://gitlab.com/bherville/mundus/issues/23)

- fix: add /reloadui warning for Measured Load times ([b52debb](https://gitlab.com/bherville/mundus/commit/b52debb))

- Merge branch '20-version-fix' into 'main' ([ddb5506](https://gitlab.com/bherville/mundus/commit/ddb5506)), closes [#20](https://gitlab.com/bherville/mundus/issues/20)

- style: remove inline changelog rendering in about screen ([eb42229](https://gitlab.com/bherville/mundus/commit/eb42229))

- chore: remove debug prompts blocking execution termination ([08f0490](https://gitlab.com/bherville/mundus/commit/08f0490))

- chore: rename About Mundus to About in Sidebar ([a1ac248](https://gitlab.com/bherville/mundus/commit/a1ac248))

- chore: update wails frontend bindings for load metrics ([5de864e](https://gitlab.com/bherville/mundus/commit/5de864e))

- fix: build artifacts using correctly bumped version during release ([b2d22c5](https://gitlab.com/bherville/mundus/commit/b2d22c5))

## 0.19.0 (2026-06-22)

### General

- Merge branch '19-addon-load-time-analysis' into 'main' ([f12aea5](https://gitlab.com/bherville/mundus/commit/f12aea5))

- Merge branch 'main' into 19-addon-load-time-analysis ([a54b462](https://gitlab.com/bherville/mundus/commit/a54b462))

- style: improve PerformanceView responsiveness and explain Impact Score ([d529d70](https://gitlab.com/bherville/mundus/commit/d529d70))

- chore: clean up old PerformanceAnalysisModal.tsx and update version manifests ([870a97d](https://gitlab.com/bherville/mundus/commit/870a97d))

- chore: remove InstallMundusProfiler from wails bindings ([3296e5a](https://gitlab.com/bherville/mundus/commit/3296e5a))

- feat: implement addon load time analysis and companion profiler ([31e6ed3](https://gitlab.com/bherville/mundus/commit/31e6ed3))

- feat: internal mundus addon provider for managed profiler ([d3cbe25](https://gitlab.com/bherville/mundus/commit/d3cbe25))

- feat: move Impact Analysis to dedicated view tab ([de3b064](https://gitlab.com/bherville/mundus/commit/de3b064))

- fix: change profiler version to 0.0.1 ([81f665d](https://gitlab.com/bherville/mundus/commit/81f665d))

- fix: correctly handle 0ms load times and N/A states in UI ([d886cf0](https://gitlab.com/bherville/mundus/commit/d886cf0))

- fix: use composite provider in app startup and throw error in installAddon ([15c62e8](https://gitlab.com/bherville/mundus/commit/15c62e8))

- Merge branch '17-change-log' into 'main' ([cf6cfab](https://gitlab.com/bherville/mundus/commit/cf6cfab))

- fix: resolve duplicate changelogs, update UI, fix Windows updater elevation, and correct installer b ([3f8f933](https://gitlab.com/bherville/mundus/commit/3f8f933))

## 0.18.0 (2026-06-21)

### General

- Merge branch '17-change-log' into 'main' ([9e891b6](https://gitlab.com/bherville/mundus/commit/9e891b6)), closes [#17](https://gitlab.com/bherville/mundus/issues/17)

- style: organize action bar buttons into primary and external groups ([2abb575](https://gitlab.com/bherville/mundus/commit/2abb575))

- fix: support changelog version headers with inline descriptions ([918747c](https://gitlab.com/bherville/mundus/commit/918747c))

- fix: toggle alignment and changelog overview version display ([c80c24d](https://gitlab.com/bherville/mundus/commit/c80c24d))

- docs: update changelogParser comment ([cbf805d](https://gitlab.com/bherville/mundus/commit/cbf805d))

- feat: implement addon changelog display, version selector, and bbcode parser ([68ce91a](https://gitlab.com/bherville/mundus/commit/68ce91a))

## 0.17.0 (2026-06-21)

### General

- Merge branch '17-change-log' into 'main' ([089cceb](https://gitlab.com/bherville/mundus/commit/089cceb))

- ci: optimize resource requests and limit concurrency ([0141bb2](https://gitlab.com/bherville/mundus/commit/0141bb2))

- feat: add changelog modal to view release notes ([ec62f4f](https://gitlab.com/bherville/mundus/commit/ec62f4f))

## 0.16.0 (2026-06-21)

### General

- Merge branch '16-update-check-transparency' into 'main' ([7e95b50](https://gitlab.com/bherville/mundus/commit/7e95b50)), closes [#16](https://gitlab.com/bherville/mundus/issues/16)

- feat: enhance app update check with detailed progress logging ([8b5323b](https://gitlab.com/bherville/mundus/commit/8b5323b))

- Merge branch 'fix-addon-toggling-ui' into 'main' ([dd1971c](https://gitlab.com/bherville/mundus/commit/dd1971c))

- fix: resolve addon toggle UI state and add enabled/disabled sort ([ce66c18](https://gitlab.com/bherville/mundus/commit/ce66c18))

## 0.15.0 (2026-06-21)

### General

- Merge branch '13-auto-update' into 'main' ([1705de7](https://gitlab.com/bherville/mundus/commit/1705de7)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)

- feat: implement app auto-update via gitlab pages ([6b7496f](https://gitlab.com/bherville/mundus/commit/6b7496f)), closes [#13](https://gitlab.com/bherville/mundus/issues/13)

- feat: implement native b2 authorization for private bucket updates ([99c2d2b](https://gitlab.com/bherville/mundus/commit/99c2d2b))

- feat: migrate auto-updater hosting from gitlab pages to backblaze b2 ([1256484](https://gitlab.com/bherville/mundus/commit/1256484))

- fix: host binaries directly on gitlab pages to bypass private repo auth ([c1bddb9](https://gitlab.com/bherville/mundus/commit/c1bddb9))

- Merge branch '15-perf-optimize-gitlab-ci-pipeline-and-kubernetes-runner-performance' into 'main' ([3fd09bc](https://gitlab.com/bherville/mundus/commit/3fd09bc)), closes [#15](https://gitlab.com/bherville/mundus/issues/15)

- perf: optimize GitLab CI pipeline and Kubernetes runner performance ([42fed1a](https://gitlab.com/bherville/mundus/commit/42fed1a)), closes [#15](https://gitlab.com/bherville/mundus/issues/15)

## 0.14.0 (2026-06-20)

### General

- Merge branch '11-addon-details-view-ui' into 'main' ([672a3ec](https://gitlab.com/bherville/mundus/commit/672a3ec)), closes [#11](https://gitlab.com/bherville/mundus/issues/11) [#11](https://gitlab.com/bherville/mundus/issues/11)

- fix: use custom appicon in about page ([c4063b4](https://gitlab.com/bherville/mundus/commit/c4063b4))

- fix: use GitLab icon instead of GitHub on About page ([cc62b30](https://gitlab.com/bherville/mundus/commit/cc62b30))

- chore: update wails bindings for GetVersion ([7aa12e0](https://gitlab.com/bherville/mundus/commit/7aa12e0))

- feat: Add addon details view slide-over drawer UI (resolves #11) ([b803b7e](https://gitlab.com/bherville/mundus/commit/b803b7e)), closes [#11](https://gitlab.com/bherville/mundus/issues/11)

- feat: determine version dynamically from backend via embedded wails.json ([948b97b](https://gitlab.com/bherville/mundus/commit/948b97b))

- style: update Profiles page to use app-wide themes and components ([cbb88cb](https://gitlab.com/bherville/mundus/commit/cbb88cb))

## 0.13.0 (2026-06-20)

### General

- chore: add stdin pause to debug build to prevent console from closing immediately on exit ([713f32e](https://gitlab.com/bherville/mundus/commit/713f32e))

- chore: temporarily enable debug build and console stdout to diagnose silent crash on user machine ([2ae45ee](https://gitlab.com/bherville/mundus/commit/2ae45ee))

- chore: trigger release pipeline ([f5b0f25](https://gitlab.com/bherville/mundus/commit/f5b0f25))

- chore(ci): set GIT_DEPTH to 0 for full tag history in semantic-release ([cf12fa9](https://gitlab.com/bherville/mundus/commit/cf12fa9))

- Merge branch '10-branding-and-about-screen' into 'main' ([414d07e](https://gitlab.com/bherville/mundus/commit/414d07e)), closes [#10](https://gitlab.com/bherville/mundus/issues/10)

- fix(core): initialize contexts map in default config to prevent nil map panic on first launch ([ae4fb5f](https://gitlab.com/bherville/mundus/commit/ae4fb5f))

- fix(core): populate active context paths into legacy config structure to resolve relative path bugs ([5341abf](https://gitlab.com/bherville/mundus/commit/5341abf))

- fix(desktop): extract numeric ESOUI ID from URL before queuing downloads to prevent 404 errors ([28563a0](https://gitlab.com/bherville/mundus/commit/28563a0))

- fix(desktop): improve Minion import performance and remove debug window ([fbf90c3](https://gitlab.com/bherville/mundus/commit/fbf90c3))

- fix(installer): remove quotes around DisplayIcon registry value to fix generic icon bug in windows i ([2208a44](https://gitlab.com/bherville/mundus/commit/2208a44))

- fix(ui): strip BBCode tags and decode HTML entities in addon descriptions ([55be75e](https://gitlab.com/bherville/mundus/commit/55be75e))

- fix(windows): force icon regeneration and add silent crash logging ([7f3749b](https://gitlab.com/bherville/mundus/commit/7f3749b))

- fix(windows): force kill running mundus.exe in setup and redirect stdout for Windows GUI crash loggi ([f6fd954](https://gitlab.com/bherville/mundus/commit/f6fd954))

- fix(windows): resolve stale icon caching and WebView2 runtime errors ([d5fedc0](https://gitlab.com/bherville/mundus/commit/d5fedc0))

- fix(windows): revert to pure Go WebView2Loader to avoid missing C++ DLL dependencies on non-dev mach ([5c239fa](https://gitlab.com/bherville/mundus/commit/5c239fa))

- fix(windows): switch to -webview2 embed to force silent WebView2 deployment/repair on corrupt target ([350a89e](https://gitlab.com/bherville/mundus/commit/350a89e))

- fix(windows): switch to native_webview2loader to resolve silent crash on Explorer launch ([6b82734](https://gitlab.com/bherville/mundus/commit/6b82734))

- feat: Add branding and about screen for work item 10 ([65467b7](https://gitlab.com/bherville/mundus/commit/65467b7))

- feat(installer): add .onInit function to silently uninstall previous version for clean upgrades ([1b17400](https://gitlab.com/bherville/mundus/commit/1b17400))

- feat(installer): add publisher, icon, and size metadata to registry and add finish page to launch UI ([0ce01c2](https://gitlab.com/bherville/mundus/commit/0ce01c2))

- feat(installer): dynamically hide launch checkbox if desktop UI is not installed ([5471d07](https://gitlab.com/bherville/mundus/commit/5471d07))

- feat(windows): fix exe icons, version info metadata, and Explorer launching issues ([a4abc5b](https://gitlab.com/bherville/mundus/commit/a4abc5b))

- docs: update EULA to adhere to Microsoft Edge WebView2 redistribution terms and disclosures ([e8f0355](https://gitlab.com/bherville/mundus/commit/e8f0355))

- Fix Windows UI startup and fully implement logging flags ([3e54852](https://gitlab.com/bherville/mundus/commit/3e54852))

- Merge branch 'fix-linux-packages-release' into 'main' ([8b333b9](https://gitlab.com/bherville/mundus/commit/8b333b9))

- Merge branch 'fix-windows-startup' into 'main' ([b929959](https://gitlab.com/bherville/mundus/commit/b929959))

- fix(release): add linux deb and rpm packages to release assets ([5d73f00](https://gitlab.com/bherville/mundus/commit/5d73f00))

## 0.10.0 (2026-06-19)

### General

- Merge branch '8-implement-linux-installer' into 'main' ([2e1b03a](https://gitlab.com/bherville/mundus/commit/2e1b03a)), closes [#8](https://gitlab.com/bherville/mundus/issues/8)

- feat: implement linux installer build process for deb and rpm ([9ef5a2f](https://gitlab.com/bherville/mundus/commit/9ef5a2f))

- Merge branch '9-nsis-ui-launch-fix' into 'main' ([4f60a1f](https://gitlab.com/bherville/mundus/commit/4f60a1f))

- fix: set webview2 user data path to appdata to allow UI to launch when installed in Program Files ([59f9a69](https://gitlab.com/bherville/mundus/commit/59f9a69))

- Merge branch '9-nsis-ui-launch-fix' into 'main' ([e4bd828](https://gitlab.com/bherville/mundus/commit/e4bd828)), closes [#9](https://gitlab.com/bherville/mundus/issues/9)

- Merge branch 'chore/optimize-ci-builds' into 'main' ([c27a8a7](https://gitlab.com/bherville/mundus/commit/c27a8a7))

- fix: use /oname in NSIS script to avoid AV file locking issues during Rename ([4be13e4](https://gitlab.com/bherville/mundus/commit/4be13e4))

- ci: organize release artifacts by categorizing checksums as other ([abab5f0](https://gitlab.com/bherville/mundus/commit/abab5f0))

- Merge branch '7-ci-move-builds' into 'main' ([2730ec0](https://gitlab.com/bherville/mundus/commit/2730ec0)), closes [#7](https://gitlab.com/bherville/mundus/issues/7)

- Merge branch 'chore/optimize-ci-builds' into 'main' ([822ea77](https://gitlab.com/bherville/mundus/commit/822ea77))

- ci: delegate wails frontend build to nx to utilize caching ([695a1e9](https://gitlab.com/bherville/mundus/commit/695a1e9))

- ci: eliminate redundant builds in test pipeline ([d561b1b](https://gitlab.com/bherville/mundus/commit/d561b1b))

- ci: move Linux and Windows package builds to separate build stages ([5d86036](https://gitlab.com/bherville/mundus/commit/5d86036)), closes [#7](https://gitlab.com/bherville/mundus/issues/7)

- ci: specify cache outputs for build targets to properly cache binaries ([d28aa04](https://gitlab.com/bherville/mundus/commit/d28aa04))

- fix: trigger patch release ([a25a740](https://gitlab.com/bherville/mundus/commit/a25a740))

## 0.9.0 (2026-06-19)

### General

- Merge branch '6-feat-windows-nsis-installer-for-mundus-ui-and-cli' into 'main' ([828e301](https://gitlab.com/bherville/mundus/commit/828e301)), closes [#6](https://gitlab.com/bherville/mundus/issues/6)

- Fix: Intermediate layers of the builder image are now pushed so Kaniko doesnt have to completely reb ([1420f4a](https://gitlab.com/bherville/mundus/commit/1420f4a))

- feat: Windows NSIS Installer for Mundus UI and CLI ([5a2f814](https://gitlab.com/bherville/mundus/commit/5a2f814))

- feat: Windows NSIS Installer for Mundus UI and CLI ([bbc5718](https://gitlab.com/bherville/mundus/commit/bbc5718))

## 0.8.0 (2026-06-19)

### General

- Merge branch '5-add-cobra-logging-flags' into 'main' ([02d014f](https://gitlab.com/bherville/mundus/commit/02d014f)), closes [#5](https://gitlab.com/bherville/mundus/issues/5)

- feat: add Cobra CLI logging flags to UI binary ([653884d](https://gitlab.com/bherville/mundus/commit/653884d))

- Merge branch '3-implement-more-unit-tests' into 'main' ([4a31f9a](https://gitlab.com/bherville/mundus/commit/4a31f9a)), closes [#3](https://gitlab.com/bherville/mundus/issues/3)

- fix: incorrect webview2 runtime ([d30f429](https://gitlab.com/bherville/mundus/commit/d30f429))

- ci: cache Go modules in GitLab CI to resolve cache warning ([3de467f](https://gitlab.com/bherville/mundus/commit/3de467f))

- test: implement core, cli, and frontend unit testing (#3) ([cce2a80](https://gitlab.com/bherville/mundus/commit/cce2a80)), closes [#3](https://gitlab.com/bherville/mundus/issues/3)

## 0.7.0 (2026-06-19)

### Features

- migrate from changesets to semantic-release ([078ad53](https://gitlab.com/bherville/mundus/commit/078ad53d389e34c4b2c5e86cd7a22fbdb9676a6f))

### Fixes

- remove wails clean flag to preserve linux binaries during windows build ([6afed49](https://gitlab.com/bherville/mundus/commit/6afed499ae55bdffb4ba8f289aec88c565d325d7))

## 0.5.6

### Patch Changes

- Added LICENSE

## 0.5.5

### Patch Changes

- Added Missing Release Artifacts

## 0.5.4

### Patch Changes

- The Windows binaries are now generated via linux builder

## 0.5.3

### Patch Changes

- Fixed Tailwind v4 Build Issue

## 0.5.2

### Patch Changes

- Fixed Incorrect NPM Install Method

## 0.5.1

### Patch Changes

- fix: use robust 100% height instead of vh to ensure webview scaling on window resize

## 0.5.0

### Minor Changes

- feat: implement multi-context support (#26)

  ### Multi-Environment Support & UI Enhancements

- **Auto-Detect**: Scans available local drives and explicitly locates Windows User folders (even under Wine/Proton linux translations) to find "Live" and "PTS" ESO environments.

- **Context Management**: Added robust switching between Live and PTS environments, both in the UI Sidebar and via the CLI.

- **UI Consolidation**: Removed the redundant "Updates" screen, moving update indicators and checks directly into the "My Addons" view.

- **Persistent Defaults**: Context switching now permanently saves your preferred default context across application restarts.

- **CLI Parity**: Added `mundus-cli context auto-detect` command to mirror frontend capabilities.

### Patch Changes

- perf: optimize addon update checks and resolve UI freeze

  ### Update Checking Optimizations

- **API Migration**: Migrated ESOUI update checking from HTML scraping to the official JSON API (`api.mmoui.com/v3`).

- **Caching**: Implemented in-memory caching for the 2.4MB API file list.

- **Speed**: Removed hard-coded sleep delays from the CLI and Desktop update loops, as network delays are no longer necessary.

- **Force Update**: Added force-update functionality with a cache clearing interface (`--force` in CLI, `force` arg in UI).

- **Stability**: Implemented IPC event throttling (max 10fps) in the queue manager to resolve React UI freezes caused by high-throughput synchronous progress emissions.

## 0.4.0

### Minor Changes

- Added a Linking Wizard to interactively help users resolve and link unmanaged addons with ESOUI.

## 0.3.0

### Minor Changes

- Added a Linking Wizard to interactively help users resolve and link unmanaged addons with ESOUI.

## 0.2.2

### Patch Changes

- Fix addon update detection discrepancy where Mundus reported completely different addons needing updates than Minion due to bugs in version comparison. Also fixed a CI build failure on Windows runners by using cross-platform environment variables.

- fix(desktop): resolve duplicate React keys and unstable sorting for multi-folder addons under Needs Attention

## 0.2.1

### Patch Changes

- Fix addon update detection discrepancy where Mundus reported completely different addons needing updates than Minion due to bugs in version comparison. Also fixed a CI build failure on Windows runners by using cross-platform environment variables.

## 0.2.0

### Minor Changes

- ### Architectural Overhaul: Go Workspace Monorepo & CLI Extraction

  This release introduces a major architectural restructuring of the backend, transitioning the codebase into a robust Go Workspace (`go.work`) monorepo.

  **Key Changes:**

  1. **Independent CLI Executable (`apps/cli`)**

- Extracted the headless CLI functionality from the Wails UI runtime.

- The CLI is now an independent peer project powered by Cobra and Viper.

- It supports listing, installing, searching, and managing backups entirely from the terminal, with options for JSON/YAML/Table output formats (`--output`).

- Added a highly detailed, real-time progress bar interface for `update` commands with dynamic rendering.

- The `update` subcommand now processes both update checks and installations concurrently, governed by a configurable `--concurrency` flag (defaulting to 3) to mirror the UI queue's performance while still enforcing strict API rate-limit delays.

- Added `--dry-run` flag support to quickly preview pending updates without initiating the download sequence. 2. **Core Logic Extraction (`libs/core`)**

- Decoupled all shared business logic (`manager`, `store`, `backup`, `profile`, `provider`, `esoui`) from the `apps/desktop/internal` namespace.

- Shifted these packages into a standalone, versionable Go module: `libs/core`.

- The Wails Desktop UI now imports from `gitlab.com/bherville/mundus/libs/core`, drastically reducing its footprint and isolating GUI concerns from core functionality. 3. **CI/CD Pipeline & Nx Enhancements**

- Updated GitHub Action workflows (`pr.yml` and `release.yml`) to cleanly cross-compile both the Wails UI and the CLI binaries simultaneously using dynamic matrix strategies.

- Wired up Nx `project.json` configurations (`windows-amd64`, `linux-amd64`, `linux-arm64`) across `apps/desktop` and `apps/cli` to support seamless, unified build execution and checksum generation across both applications.

- Transitioned CI runner commands from `npx` to `pnpm` to eliminate internal `.npmrc` configuration warnings during builds.

  ### UI & UX Standardizations
  1. **`AddonUrlInput` Standardization**

- Introduced a highly reusable, centralized React component (`AddonUrlInput.tsx`) to handle ESOUI URL parsing states.

- Completely refactored the UI to deploy this component across all applicable interfaces: `DownloadsView`, `UnmanagedResolver`, and `ResolveConflictModal`.

- The `Resolve Match` modal now provides users with a direct fallback mechanism to manually paste an Addon URL or ID if auto-resolution fails or no potential matches are found.

  ### Bug Fixes

- **Needs Attention False Positives:** Resolved a persistent backend versioning issue where addons containing non-SemVer compliant version formats (e.g., 4-part versions like `2.0.1.9` found in `Shissu's LUA Memory`) were falling back to a fragile string-equality check. Replaced the logic with a robust, dynamically-sized numerical string parser and integrated preemptive whitespace trimming, successfully preventing these addons from being indefinitely flagged as "Needs Attention" or conflicting.

## 0.1.15

### Patch Changes

- Fixed Versioning

  ## Changes

- The last updated date is now presented in the header of the AddonDetailsModal slide out panel

- The `Tasks` card in the sidebar is now expanded by default

  ## Fixes

- Fixed issue in build pipeline causing the releases to get incorrectly versioned

- Fixed Versioning

  ## Changes
  - The last updated date is now presented in the header of the AddonDetailsModal slide out panel
  - The `Tasks` card in the sidebar is now expanded by default

  ## Fixes
  - Fixed issue in build pipeline causing the releases to get incorrectly versioned

## 0.1.14

### Patch Changes

- Resolved frontend and windows build failures

  ## Fixes

- frontend: replaced removed `Gitlab` icon from `lucide-react` with `SiGitlab`
  from `@icons-pack/react-simple-icons`. Lucide removed all brand icons
  in v1.0+, which was causing Rollup to fail during the frontend build.

- backend: added missing `goversioninfo` dependency to `go.mod` to resolve
  the Windows resource generation failure during the Docker build.

- Resolved frontend and windows build failures

  ## Fixes
  - frontend: replaced removed `Gitlab` icon from `lucide-react` with `SiGitlab`
    from `@icons-pack/react-simple-icons`. Lucide removed all brand icons
    in v1.0+, which was causing Rollup to fail during the frontend build.
  - backend: added missing `goversioninfo` dependency to `go.mod` to resolve
    the Windows resource generation failure during the Docker build.

## 0.1.12

### Patch Changes

- Added Last Updated Version

  ## New Features

- The UI will now show the last date an Addon was updated in the main AddonCards and AddonDetails screens

- Added Last Updated Version

  ## New Features
  - The UI will now show the last date an Addon was updated in the main AddonCards and AddonDetails screens

## 0.1.11

### Patch Changes

- Optional Syntax Helper

  ## Changes

- The Autocomplete Search bar now has the ability to show/not show the syntax helper.

- The Autocomplete Search instance in the DownloadsView no longer shows the syntax helper as its not useful

- Optional Syntax Helper

  ## Changes
  - The Autocomplete Search bar now has the ability to show/not show the syntax helper.
  - The Autocomplete Search instance in the DownloadsView no longer shows the syntax helper as its not useful

## 0.1.10

### Patch Changes

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  ## Added

- **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.

- **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.

- **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.

- **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.

- **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

  ## Fixed

- **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  ## Added
  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

  ## Fixed
  - **Missing Addon Management** - Fixed issue where addons installed via the `Resolve Missing Dependencies` wizard weren't actually installed

## 0.1.9

### Patch Changes

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

- **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.

- **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.

- **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.

- **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.

- **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

- Implement decentralized addon catalog search, local disk caching, and dependency UI improvements:

  - **Decentralized Addon Catalog Search**: Implemented direct search against the ESOUI API, bypassing the central `mundus-catalog` service.
  - **Local Disk Caching**: Added local disk caching in the user's config directory (`os.UserConfigDir()/mundus/filelist.json`) with a 24-hour expiration for the ESOUI catalog data. This mitigates API rate limits and IP ban risks.
  - **Filtered Dummy Dependencies**: Excluded dummy addon dependencies (e.g. data storage folders such as `AUI_FightData` or `CombatMetricsFightData`) from the dependency parser.
  - **Dependency UI Separation**: Split the unified dependency toggle in `AddonCard` into distinct "Depends On" and "Required By" sections.
  - **Advanced Search Integration**: Added autocomplete search to the Downloads view and an "Advanced Search" shortcut to the My Addons page.

## 0.1.8

### Patch Changes

- Fixed Tests Command

## 0.1.7

### Patch Changes

- Testing release pipeline

## 0.1.6

### Patch Changes

- Fixed Build Flow

- fix: sort function for addons now strictly sorts Needs Attention items at the top and correctly handles case-insensitivity

- fix: make addon manifest parsing case-insensitive and properly handle extensions

## 0.1.5

### Patch Changes

- Group Runner Support

- feat: implement queue system settings and concurrency limiters

## 0.1.4

### Patch Changes

- Added Missing Release Artifacts

- Implement dependency visualization and orphaned library cleanup tool (issue 25), and fix uninstallation bug.

## 0.1.3

### Patch Changes

- The Windows binaries are now generated via linux builder

- Added search, filter, and sort capabilities to the My Addons screen, including Author filters and an optimized Auto-Linker fuzzy matching algorithm.

## 0.1.2

### Patch Changes

- Fixed Tailwind v4 Build Issue

- Feature: Added "Automatically Check for Updates" on launch, a background scanning indicator, and an "Update All" button on the My Addons page.

## 0.1.1

### Patch Changes

- Refactored Settings into subpages and added hash-based routing.

- Implement Addon Profiles / Loadouts to quickly swap between addon setups, and added Cloud Sync configuration for custom prefixes and direct backend linking.

- Implement Cloud Sync for backups (Google Drive and S3)

## 0.0.3

### Minor Changes

- feat: implement addon action menu and saved variables path config

- Implemented a new Theme System allowing users to switch between Light, Dark, and System default UI modes.

## 0.0.2

### Patch Changes

- Refactored React components to enforce reuse, implemented background task cancellation in backend and frontend, and excluded unmanaged addons from update checks.

  ### Features & Refactoring

- **Background Task Cancellation**: Upgraded the queue manager (`internal/queue/queue.go`) to use Go's standard `context.Context` to cleanly abort running operations. Refactored backend task handlers in `app.go` (`autoLinkUnmanaged`, `QueueUpdateCheck`, `QueueDownload`) to check `ctx.Done()` and exit gracefully. Added a "Cancel Task" button to the task UI and updated statuses.

- **Unmanaged Addon Update Exclusions**: Excluded unmanaged addons from update checks in `QueueUpdateCheck` to prevent redundant ESOUI API calls. Added a dedicated "Unmanaged Addons" section in the Updates view to display these addons.

- **Component Standardization**: Created `UIComponents.tsx` (reusable components for Loading, Error, Empty State, and Page Headers) and `TaskComponents.tsx` (reusable components for Task Status Badges, Logs, and Queue Cancel button) to eliminate UI duplication. Refactored `InstalledView`, `UpdatesView`, `DownloadsView`, `QueueView`, `QueueModal`, and `Sidebar` to consume these shared components.

- Updated GitHub Actions checkout, setup-node, and action-setup workflows to use v6 to resolve Node.js 20 deprecation warnings.

## 0.0.1

### Minor Changes

- feat: implement addon action menu and saved variables path config

### Patch Changes

- Initial release of the Mundus application with automated CI/CD!

  ### Features

- **Application Core**: Built with Wails, Go, and React.

- **ESOUI Integration**: Search, download, and install add-ons directly from ESOUI.

- **Local Management**: Scan and auto-link unmanaged add-ons from your local ESO directory.

- **Minion Import**: Import existing `minion.xml` configuration to seamlessly migrate your add-ons.

- **Export/Import**: Backup your add-on list to CSV/JSON format.

- **Background Queue**: Asynchronous downloading and installation system for add-ons.

  ### UI & UX

- Modern, responsive React+Vite frontend with views for Queue Management, Installed Addons, and Settings.

- Quick setup wizard for first-time users.

  ### Infrastructure

- Automated multi-platform builds for Windows (x64/ARM) and Linux (x64/ARM).

- Husky pre-push hooks to enforce changesets and ensure clean commits.

- feat(ci): automate version bumping and releases without a PR

- fix: add implicitDependencies to desktop project to avoid nx race condition

- fix: add version fields to package.json so changesets can bump them

- fix: add root to pnpm workspace
