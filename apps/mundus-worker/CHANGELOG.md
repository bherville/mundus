# mundus-worker

## 0.69.0

### Minor Changes

### Improvements

- **GitHub App Feedback Authentication**: In-app feedback tickets now authenticate via a dedicated GitHub App (`mundus-feedback[bot]`) with automatic short-lived token rotation, falling back to `GITHUB_FEEDBACK_TOKEN` when App credentials are unset.

## 0.68.1

### Patch Changes

### Fixes

- **Golden Vendor Monster Helm Classification**: Fixed an issue where Golden Vendor monster helms with ESO head-slot names such as _Domihaus's Visage_ (as well as cowls, hoods, coifs, caps, crowns, and casques) could be misclassified as Jewelry instead of a Monster Helm. Monster helms and shoulders now consistently display with armor classification, slot metadata, and Bind on Pickup status in Weekly Vendors.

## 0.68.0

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

## 0.67.0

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

## 0.66.0

### Minor Changes

### Features

- **Privacy Policy & Terms of Service Pages**: Added server-rendered Privacy Policy (`/mundus/privacy`, `/privacy`) and Terms of Service (`/mundus/terms`, `/terms`) pages with full Google API Services User Data Policy & `drive.file` Limited Use disclosures, plus footer links across the Mundus web portal and Weekly Vendors page.

## 0.65.0

### Minor Changes

### Features

- **Google Drive Cloud Backup Integration**: Signing in with or linking a **Google** account to your Mundus Account now unlocks Google Drive `SavedVariables` cloud backups with seamless background token refresh and one-click linking directly from **Settings -> Backups & Cloud**. [Help: mundus-account#google-drive-integration]
- **Multi-Provider & Legacy Drive Prompts**: Players signed in with **GitLab** (or holding an older standalone Google Drive token) see guided prompts in **Settings -> Mundus Account** and **Settings -> Backups & Cloud** to link Google and migrate cloud backups. [Help: mundus-account#linked-providers]

### Fixes

- **GitLab Account Linking Reliability**: Fixed OAuth token exchange (`invalid_code`) and cross-email account linking issues when connecting a GitLab account to an existing Mundus Account, and surfaced clearer diagnostics when OAuth provider credentials are missing or rejected.

## 0.64.0

### Minor Changes

### Features

- **Mundus Account Sign-In**: Added passwordless Mundus Account authentication powered by Google and read-only GitLab sign-in in **Settings -> Mundus Account**, with full `mundus-cli account` parity including headless `--device` code login. [Help: mundus-account#overview]
- **Multi-Provider Account Linking**: Link Google and GitLab together onto one Mundus Account and manage connected sign-in methods with built-in protection against unlinking your last remaining provider. [Help: mundus-account#linked-providers]
- **Legacy Social Handle Migration**: Existing players with a standalone social `@handle` can link it to their Mundus Account in one click (or via `mundus-cli account link-handle`), preserving their friends list, blocked users, and Social Inbox history. [Help: mundus-account#legacy-handle-migration]
- **Mundus Account Privacy Toggle**: Added an opt-out toggle and endpoint disclosure for Mundus Account authentication in **Settings -> Privacy & Network**.

### Documentation & Help

- **Mundus Account Guide**: Added an in-app Help Center guide covering Google and read-only GitLab sign-in, provider linking, legacy handle migration, and privacy controls, plus updated CLI and privacy reference documentation. [Help: mundus-account]

## 0.63.2

### Patch Changes

### Fixes

- **Weekend Vendor Schedule & Timers**: Corrected the arrival and departure schedule for The Golden (Adhazabi Aba-daro), The Golden's Assistant (Dalvin Lindres), and the Luxury Furnisher (Zanil Theran) to **Saturday 00:00 UTC – Monday 12:00 UTC** (Friday evening arrival in North America) so active status indicators and reset countdowns match in-game availability.
- **Vendor Archive Date Display**: Fixed weekend rotation dates shifting backward by one day in Western Hemisphere timezones by formatting rotation windows in UTC.
- **Luxury Furnisher Locations**: Updated Zanil Theran's vendor location details to include both Cicero's Food & General Goods (Hollow City, Coldharbour) and Belkarth Festival Grounds (Craglorn).

### Documentation & Help

- **Weekly Reset Tracker Guide**: Updated the Weekly Reset Tracker schedule table and Luxury Furnisher locations in the in-app Help Center. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.63.1

### Patch Changes

### Improvements

- **Automatic Submit-Time Timestamp**: Feedback tickets now capture your local and UTC submission date and time automatically at the moment you submit (or open in GitLab), removing the manual **Refresh Timestamp** button from the Feedback screen. [Help: troubleshooting-and-performance#submitting-feedback]
- **Detailed Hardware & Platform Diagnostics**: When **Include Local Platform & Hardware Info** is enabled, feedback tickets now include your OS version/distribution, CPU model and core count, total system RAM, and display resolution/scaling to help troubleshoot performance and UI issues—with full opt-out support to omit all local details. [Help: troubleshooting-and-performance#submitting-feedback]

### Documentation & Help

- **Feedback Guide Clarification**: Updated the **Submitting Feedback & Bug Tickets** guide to explain automatic submit-time timestamping and the optional hardware specifications included when local platform info is enabled. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.63.0

### Minor Changes

### Features

- **In-App Feedback & Bug Reporting**: Added a dedicated **Feedback** screen in the sidebar (with quick links from **About** and **Help**) so players can submit bug reports, troubleshooting issues, feature suggestions, and UI feedback directly from Mundus or via a pre-filled browser ticket. [Help: troubleshooting-and-performance#submitting-feedback]
- **Automatic Version, Date & Time Tagging**: Feedback tickets automatically capture your current Mundus version, submission date and time (local and UTC), and platform details so you never have to look them up or be asked for your version later. [Help: troubleshooting-and-performance#submitting-feedback]
- **Transparent Data Disclosure & Privacy Controls**: Added an explicit **What Information Is Captured & Submitted** panel with per-ticket toggles and **Settings -> Privacy** defaults, allowing you to exclude local platform info, version/timestamp metadata, or optional redacted diagnostics while still submitting feedback. [Help: troubleshooting-and-performance#submitting-feedback]
- **CLI Feedback Commands**: Added `mundus-cli feedback categories`, `mundus-cli feedback preview`, and `mundus-cli feedback submit` (with `--no-system-info`, `--no-version-info`, and `--include-diagnostics` flags) for full terminal parity. [Help: cli-reference]

### Documentation & Help

- **Feedback User Guide**: Added a step-by-step **Submitting Feedback & Bug Tickets** guide in **Help & User Guides** explaining feedback categories, automatic version tagging, privacy opt-out controls, and CLI usage. [Help: troubleshooting-and-performance#submitting-feedback]

## 0.62.4

### Patch Changes

### Improvements

- **Mundus Admin & Worker Branding**: Renamed the `social-admin` and `social-worker` workspace packages to `mundus-admin` and `mundus-worker` and aligned remaining admin console labels with Mundus Administration.

## 0.62.3

### Patch Changes

### Improvements

- **Unified Bherville Apps Design System**: Aligned the Public Weekly Vendors site (`/mundus/vendors/`), Mundus Admin Console (`/mundus/admin/`), standalone Mundus web landing page, and email verification screen with the `apps.bherville.com` obsidian, gold, and cyan glassmorphism theme and floating pill navigation.
- **Weekly Vendors Hero & Card Polish**: Added live Weekend and Tuesday Reset countdown status cards, quality-accented item cards, and streamlined filter controls on `/mundus/vendors/`.
- **Mundus Admin Console Polish**: Unified admin branding to **Mundus Admin**, added a mobile navigation drawer, and added a Weekly Vendor Rests overview banner on the admin Dashboard.

## 0.62.2

## 0.62.1

## 0.62.0

### Minor Changes

### Features

- **Extended Weekly Vendor Coverage**: Added live weekly inventory tracking for the Imperial City **Tel Var Equipment Merchant** and **Chronicler Firandil** (Scholarium Script Merchant) alongside the existing weekend and Infinite Archive vendors.
- **Pluggable Vendor Data Sources**: Weekly vendor data sources can now be inspected, refreshed individually, or enabled and disabled cleanly by administrators, with automatic fallback to curated baseline data when live sources are unavailable.
- **Public Weekly Vendors Web Proxy**: Added routing support to serve the public Weekly Vendors web view directly at `https://apps.bherville.com/mundus/vendors` without disrupting existing desktop and CLI feeds.

## 0.61.2

## 0.61.1

## 0.61.0

## 0.60.1

## 0.60.0

### Minor Changes

### Features

- **Weekly Reset Tracker (The Golden's Assistant)**: Added tracking support for **Dalvin Lindres (The Golden's Assistant)** alongside The Golden in Cyrodiil, including live weekly scraping of overflow PvP jewelry stock, historical rotation appearances, Desktop Dashboard & CLI filtering (`golden_assistant`), and weekend reset countdowns. [Help: dashboard-and-vendors#weekly-reset-tracker]

## 0.59.2

### Patch Changes

### Improvements

- **Vendor Appearance History**: Comprehensive historical appearance seeding for returning Whitestrake's Mayhem PvP jewelry sets and seasonal Luxury Furnisher offerings, ensuring only genuine debuts receive debut badges.

## 0.59.1

### Patch Changes

### Improvements

- **Vendor Appearance History & Accurate Debut Tracking**: Seeded comprehensive canonical appearance history for recurring weekly vendor items across Golden Vendor, Luxury Furnisher, and Filer Ool. Recurring stock items now accurately display historical appearance counts and last-seen timestamps, ensuring only genuine debuts receive the `★ Vendor Debut` badge.

## 0.59.0

### Patch Changes

### Fixes

- **Email Verification on Profile Update**: Automatically generate verification codes and dispatch confirmation emails when adding or updating a discovery email address in Settings -> Privacy.
- **Verification Code Prompt**: Instantly display the 6-digit verification code input and resend cooldown in the Social Profile settings view upon saving an unverified or updated email address.

### Fixes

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

### Minor Changes

### Features

- **Weekly Reset Tracker Item Cards & Depiction Icons**: Item depiction thumbnails from ESO-Hub are now displayed directly within vendor item cards with quality-colored frames (`Legendary`, `Epic`, `Superior`, `Fine`), privacy-governed loading (`remote_media`), and category vector fallbacks. [Help: dashboard-and-vendors#weekly-reset-tracker]
- **Slide-Down Tooltip Drawers**: Clicking any vendor item card smoothly expands an inline details drawer showing set bonuses `(1 item)`–`(5 items)`, furnishing dimensions, scribing script effects, quality, bind types, and direct links to ESO-Hub. [Help: dashboard-and-vendors#filtering--historical-rotations]
- **Archive Starring & Watchlist Stock Highlighting**: Players can now star items directly within the Archive tab to track past appearances. In the Watchlist tab, items currently offered by a weekly vendor are highlighted under "Available This Week (In Stock)" with vendor location, pricing, and live reset timers. [Help: dashboard-and-vendors#item-watchlist--notifications]

### Improvements

- **Unified Filter Toolbar & Layout Parity**: Search, vendor selection, and currency filters now persist across Current Inventory, Archive, and Watchlist for a cohesive, consistent browsing experience.
- **Archive Historical Pricing**: Past vendor rotations now display prices formatted as "Historical Price" indicators on both cards and slide-down details.

## 0.57.3

### Patch Changes

### Fixes

- **Vendor Sync Endpoint Security**: Restricted `/mundus/api/v1/vendors/sync` to authenticated administrators using Cloudflare Access assertions (`CF_ACCESS_AUD`) or valid `ADMIN_API_TOKEN` bearer credentials. Enforced strict HTTP `GET`/`HEAD` method filtering on public vendor feeds.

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

## 0.56.7

## 0.56.6

## 0.56.5

## 0.56.4

## 0.56.3

## 0.56.2

## 0.56.1

### Patch Changes

- Separate social profile discoverability from incoming addon sharing permissions and expose both controls in the desktop app and CLI.

## 0.56.0

## 0.55.0

## 0.54.0

## 0.53.3

## 0.53.2

## 0.53.1

## 0.53.0

### Patch Changes

- ca7cce1: Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

## 0.51.1

## 0.51.0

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

### Patch Changes

- da0809b: Fix friends and blocked users list decoding bug and show blocked users empty state in Inbox and Privacy settings

## 0.47.2

## 0.47.1

### Patch Changes

- 5997eeb: fix(social): fix friend request acceptance, improve blocked users discoverability, enrich shared addon details, and rename to Inbox

## 0.47.0

### Minor Changes

- c05e3ae: Scale Cloudflare D1 indexes, optimize queries and in-memory rate limiting, and harden the database migration pipeline.

## 0.46.1

## 0.46.0

### Minor Changes

- 4763b69: Add user blocking controls across desktop/worker and provide full social feature parity in CLI.

## 0.45.1

### Patch Changes

- 0b72887: Fix social push notifications, friend request delivery, and real-time inbox state across worker, desktop backend, and frontend.

## 0.45.0

## 0.44.1

## 0.44.0

## 0.43.2

### Patch Changes

- fe29915: Enable seamless Zero Trust authentication via Cloudflare Access JWT assertion and route admin API under /mundus/admin/api

## 0.43.1

### Patch Changes

- c8cad0c: fix(social-admin): fix CSS cascade layer margin/padding override and add custom domain routing

  - Fix CSS reset by placing box-sizing and root sizing into `@layer base`, resolving the unlayered `*` rule overriding all Tailwind v4 utility padding and margins.
  - Define `@theme` font utilities and missing keyframe animations (`animate-fadeIn`, `animate-scaleIn`).
  - Add zone routes in `apps/social-worker/wrangler.toml` for `apps.bherville.com/mundus/admin*` and `apps.bherville.com/admin*`.
  - Implement transparent routing and SPA fallback in `apps/social-worker` fetch handler to proxy admin console requests from `apps.bherville.com` to the deployed Pages instance.

## 0.43.0

### Minor Changes

- 4e35191: feat(social): implement in-app addon sharing and social inbox (#70)
- 8d61fa8: feat(social-admin): add social db admin interface and API, and enforce privacy opt-outs (#72)
