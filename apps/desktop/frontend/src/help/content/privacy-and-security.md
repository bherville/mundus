---
id: privacy-and-security
title: "Privacy & Security"
category: privacy-security
summary: "Guarded transport, opt-outs, upgrade consent, and endpoints."
tags: [privacy, network, security, endpoints, consent, opt-out, policy]
relatedViews: [settings]
cliCommand: mundus-cli context list
order: 60
---

# Privacy & Security

Mundus was designed from the ground up with a defense-in-depth **Privacy Framework**. No feature may perform undocumented or unguarded external network requests.

## Architecture

Unlike typical desktop applications where third-party HTTP libraries can make arbitrary network calls, Mundus enforces privacy at the transport layer:

- **Guarded Transport (`privacy.NewGuardedTransport`)**: All outbound HTTP traffic in `libs/core` and `mundus-cli` passes through a guarded `http.RoundTripper`. If a user opts out of a service, outbound HTTP requests are rejected deterministically before ever reaching the network socket (`privacy.ErrServiceOptedOut`).
- **AST Compiler Tests**: Mundus runs static abstract syntax tree (AST) checks during continuous integration to ensure no un-guarded `http.Get`, `http.Post`, or `http.DefaultClient` calls exist in the codebase.
- **Graceful Offline Fallbacks**: When privacy features are disabled, the UI degrades gracefully (e.g. using local placeholder artwork instead of downloading remote images, or creating direct URLs instead of querying shortener APIs).

## Upgrade Consent

When upgrading Mundus to a new version, you are never silently opted into newly introduced external services:

- Any newly introduced network service triggers the **New Privacy Features Review Modal** (`PrivacyFeatureModal`) on first startup, presented right after post-upgrade release notes (`What's New in Mundus`) so prompts never overlap.
- You can review the exact remote endpoints contacted and choose to enable or disable each capability before any network request is sent.
- If saving preferences encounters a local storage error, you can retry immediately or continue for the current session without being locked on the screen (you will be prompted again on the next launch until preferences are saved).

## Social privacy controls {#social-privacy}

Social privacy has two independent controls in **Settings → Privacy → Social** (also available in the onboarding privacy review):

- **Profile discoverability** controls who can find your profile in user search: public, friends only, or private.
- **Incoming share permissions** controls who can send addon shares to your inbox: public, friends only, or private.

Changing one control does not change the other. Existing profiles keep their previous privacy mode for both controls when the server migration runs. The CLI supports separate `--discoverability` and `--sharing` options when registering a profile; `--privacy` remains available as a compatibility default.

## Offline Fallbacks

Mundus can operate in 100% offline environments:
- **No Remote Media**: Disabling remote media uses local embedded icons for addon details, preventing MMOUI/ESOUI image hosts from logging your IP address.
- **No Background Updates**: Disabling auto-checks allows you to manage local addons manually without polling GitHub or ESOUI APIs.
- **Direct Share Links**: When the URL shortener is disabled, share links are generated client-side with base64 parameters.

## Service Privacy Guide

Click any `?` button next to a setting in **Privacy & Network** or **New Connected Features & Privacy Review** to jump directly to its explanation:

### Use URL Shortener for Shared Links {#service-share-shortener}
Uses `apps.bherville.com/mundus/s/*` to turn long shared addon packs into compact links with Discord preview cards. When disabled, Mundus creates standalone `mundus://` / base64 web links locally with zero network requests.

### Enable Remote Cloud Sync & Backups {#service-cloud-backups}
Permits Mundus to upload and download encrypted or standard backup snapshots to your connected Google Drive (`MundusBackups` folder only) or S3 bucket. Turning this off pauses remote uploads/downloads while local checkpoints continue working offline.

### Automatically Check for Application Updates {#service-app-updates}
Checks GitHub Releases (and Mundus CDN) on startup so Mundus can alert you when a new desktop release is available. Turn off to prevent automatic update checks.

### Automatically Check for Addon Updates {#service-addon-updates}
Checks ESOUI and the Mundus Catalog for newer versions of your installed addons on launch. Turn off to check only when you click Refresh manually.

### Fetch Weekly ESO Vendor Rotations {#service-weekly-vendors}
Loads this week's Golden Vendor, Luxury Furnisher, Endless Archive (Filer Ool), Tel Var, and Scholarium Script inventories into your Dashboard.

### In-App Feedback & Bug Ticket Submission {#service-feedback}
Allows sending bug reports and suggestions directly to the Mundus issue tracker. You control whether version info or basic OS/CPU metadata is pre-selected via the **Default Local Metadata** dropdown.

### Load Remote Addon Media {#service-remote-media}
Displays addon screenshots and icons hosted on ESOUI / MMOUI CDNs while browsing. When disabled, embedded placeholder icons are shown locally so external media hosts never see your IP address.

### Enable In-App Social Sharing {#service-social-sharing}
Connects to Mundus Social for `@handle` search, friend lists, and direct addon shares delivered to your Social Inbox. Configure separate **Profile Discoverability** and **Incoming Share Permissions** underneath.

### Enable Mundus Account Sign-In {#service-mundus-account}
Lets you sign in with Google (for profile + app-scoped Google Drive sync) or read-only GitLab verification (`read_user`) without passwords. Turning this off blocks outbound OAuth requests and removes account sign-in calls.

## Registered Privacy Services {#service-registry}

The following external network services are governed by the Mundus Privacy Framework:

<!-- AUTO-GENERATED-PRIVACY:START -->
| Service ID | Config Key | Category | Default | Disclosed Endpoints |
| :--- | :--- | :--- | :--- | :--- |
| **Automatically Check for Addon Updates**<br>*(addon_updates)* | `auto_check_addon_updates` | `network` | `true` | `https://api.esoui.com/*`<br>`https://apps.bherville.com/mundus/catalog/*`<br>`https://apps.bherville.com/mundus-addons/*` |
| **Automatically Check for Application Updates**<br>*(app_updates)* | `auto_check_updates` | `network` | `true` | `https://api.github.com/repos/bherville/mundus/releases`<br>`https://*.backblazeb2.com/*` |
| **Enable Remote Cloud Sync & Backups**<br>*(cloud_backups)* | `cloud_backups_enabled` | `sharing` | `true` | `https://www.googleapis.com/drive/v3/*`<br>`https://www.googleapis.com/upload/drive/v3/*`<br>`https://oauth2.googleapis.com/*`<br>`https://accounts.google.com/o/oauth2/*`<br>`https://graph.microsoft.com/v1.0/me/drive/*`<br>`https://login.microsoftonline.com/*`<br>`https://api.dropboxapi.com/*`<br>`https://content.dropboxapi.com/*`<br>`https://www.dropbox.com/oauth2/*`<br>`https://*.blob.core.windows.net/*`<br>`https://*.amazonaws.com/*` |
| **In-App Feedback & Bug Ticket Submission**<br>*(feedback)* | `feedback_enabled` | `network` | `true` | `https://apps.bherville.com/mundus/api/v1/feedback` |
| **Enable Mundus Account Sign-In**<br>*(mundus_account)* | `mundus_account_enabled` | `account` | `true` | `https://apps.bherville.com/mundus/api/auth/*`<br>`https://apps.bherville.com/mundus/api/v1/account/*` |
| **Load Remote Addon Media**<br>*(remote_media)* | `load_remote_media` | `media` | `true` | `https://cdn.esoui.com/*`<br>`https://*.mmoui.com/*`<br>`https://eso-hub.com/storage/icons/*` |
| **Use URL Shortener for Shared Links**<br>*(share_shortener)* | `share_shortener_enabled` | `sharing` | `true` | `https://apps.bherville.com/mundus/s/*` |
| **Enable In-App Social Sharing**<br>*(social_sharing)* | `social_enabled` | `social` | `true` | `https://apps.bherville.com/mundus/api/*`<br>`https://apps.bherville.com/mundus/api/v1/users/recover/*`<br>`https://apps.bherville.com/mundus/api/v1/users/verify-email/*` |
| **Fetch Weekly ESO Vendor Rotations**<br>*(weekly_vendors)* | `weekly_vendors_enabled` | `network` | `true` | `https://apps.bherville.com/mundus/vendors/*`<br>`https://apps.bherville.com/mundus/api/v1/vendors/*`<br>`https://esohelper.com/*`<br>`https://benevolentbowd.ca/*` |
<!-- AUTO-GENERATED-PRIVACY:END -->
