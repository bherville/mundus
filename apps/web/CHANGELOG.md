# web

## 0.4.0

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

## 0.3.0

### Minor Changes

### Features

- **Privacy Policy & Terms of Service Pages**: Added server-rendered Privacy Policy (`/mundus/privacy`, `/privacy`) and Terms of Service (`/mundus/terms`, `/terms`) pages with full Google API Services User Data Policy & `drive.file` Limited Use disclosures, plus footer links across the Mundus web portal and Weekly Vendors page.

## 0.2.5

### Patch Changes

### Improvements

- **Mundus Admin & Worker Branding**: Renamed the `social-admin` and `social-worker` workspace packages to `mundus-admin` and `mundus-worker` and aligned remaining admin console labels with Mundus Administration.

## 0.2.4

### Patch Changes

### Improvements

- **Unified Bherville Apps Design System**: Aligned the Public Weekly Vendors site (`/mundus/vendors/`), Mundus Admin Console (`/mundus/admin/`), standalone Mundus web landing page, and email verification screen with the `apps.bherville.com` obsidian, gold, and cyan glassmorphism theme and floating pill navigation.
- **Weekly Vendors Hero & Card Polish**: Added live Weekend and Tuesday Reset countdown status cards, quality-accented item cards, and streamlined filter controls on `/mundus/vendors/`.
- **Mundus Admin Console Polish**: Unified admin branding to **Mundus Admin**, added a mobile navigation drawer, and added a Weekly Vendor Rests overview banner on the admin Dashboard.

## 0.2.3

### Patch Changes

### Features

- **Public Weekly Vendors Web Page**: Added a public Weekly Vendor Rests web interface at `https://apps.bherville.com/mundus/vendors/` showing current and historical vendor stock for all six rotating ESO vendors with live reset countdowns, search, multi-facet filters, shareable filter URLs, and expandable ESO-Hub item details.

### Documentation & Help

- **Weekly Vendors Web Guide**: Documented the public Weekly Vendors web interface in the Dashboard & Weekly Reset Tracker guide. [Help: dashboard-and-vendors#weekly-vendors-on-the-web]

## 0.2.2

### Patch Changes

### Features

- **Public Weekly Vendors Web Page**: Added a public Weekly Vendor Rests web interface at `https://apps.bherville.com/mundus/vendors/` showing current and historical vendor stock for all six rotating ESO vendors with live reset countdowns, search, multi-facet filters, shareable filter URLs, and expandable ESO-Hub item details.

### Documentation & Help

- **Weekly Vendors Web Guide**: Documented the public Weekly Vendors web interface in the Dashboard & Weekly Reset Tracker guide. [Help: dashboard-and-vendors#weekly-vendors-on-the-web]

## 0.2.1

### Patch Changes

- c8cad0c: fix(social-admin): fix CSS cascade layer margin/padding override and add custom domain routing

  - Fix CSS reset by placing box-sizing and root sizing into `@layer base`, resolving the unlayered `*` rule overriding all Tailwind v4 utility padding and margins.
  - Define `@theme` font utilities and missing keyframe animations (`animate-fadeIn`, `animate-scaleIn`).
  - Add zone routes in `apps/social-worker/wrangler.toml` for `apps.bherville.com/mundus/admin*` and `apps.bherville.com/admin*`.
  - Implement transparent routing and SPA fallback in `apps/social-worker` fetch handler to proxy admin console requests from `apps.bherville.com` to the deployed Pages instance.

## 0.2.0

### Minor Changes

- afacff6: feat(cdn): update releases and addons endpoints to apps.bherville.com

  - Set default Cloudflare releases base URL to `https://apps.bherville.com/mundus`
  - Set default Cloudflare addons base URL to `https://apps.bherville.com/mundus-addons`
  - Added legacy fallback support to updater and addons client for `mundus.bherville.com`
  - Updated marketing/landing UI (`apps/web`) links to point to `apps.bherville.com/mundus-addons`
  - Updated `tools/cloudflare-purge.js` to purge both primary (`apps.bherville.com/mundus`) and legacy (`mundus.bherville.com/releases`) cache prefixes and files
  - Added direct worker Cache API invalidation via `Cache-Control: no-cache` requests
  - Configured CI variables in `.gitlab-ci.yml` pointing to `https://apps.bherville.com`

## 0.1.1

### Patch Changes

- 014ffa7: Create and deploy a new Cloudflare Pages website under `apps/web` hosted at `https://mundus.bherville.com`. This website serves as the landing and download page for the Mundus Elder Scrolls Online addon manager, styling it to match the Mundus Addons registry interface.
