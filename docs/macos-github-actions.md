# macOS (Apple Silicon) Release Builds on GitHub Actions

Mundus builds native `darwin/arm64` `.dmg`, `.zip`, and `mundus-cli` binaries on GitHub Actions **`macos-15`** runners inside the unified [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) pipeline alongside the Linux (`linux/amd64`) and Windows (`windows/amd64`) builds.

---

## 1. Unified Multi-OS Build & Atomic Release Flow

1. **Pull Requests & `main` Builds (`build-macos`)**:
   - Runs `tools/build-macos.sh` and `tools/package-macos.sh` natively on `macos-15`.
   - Uploads `mundus-darwin-arm64.dmg`, `mundus-darwin-arm64.zip`, `mundus-cli-darwin-arm64`, and `.sha256` checksums as workflow artifacts (`desktop-macos`).
2. **Unified `main` Release (`release`)**:
   - Downloads all three platform artifact sets (`desktop-linux`, `desktop-windows`, `desktop-macos`) into `apps/desktop/build/bin/`.
   - Runs `changeset version`, `tools/sync-app-changelog.js`, and `tools/sync-wails-info.js --sync-packages`, commits `chore(release): version packages [skip ci]`, and tags `v<version>`.
   - Uploads all binaries and a single atomic `latest-version.json` to Backblaze B2 (`tools/b2-upload.js`) and purges Cloudflare CDN caches (`tools/cloudflare-purge.js`).
   - Publishes a single GitHub Release containing curated Changeset release notes + collapsible auto-generated PR/contributor notes (via `.github/release.yml` and `softprops/action-gh-release@v2`).

---

## 2. Optional Repository Secrets

In `bherville/mundus`, go to **Settings -> Secrets and variables -> Actions**:

| Secret | Purpose |
|---|---|
| `B2_ENDPOINT` | Backblaze B2 S3-compatible endpoint (e.g. `https://s3.us-west-004.backblazeb2.com`) |
| `B2_REGION` | Backblaze B2 region (default `us-west-004`) |
| `B2_BUCKET_NAME` | Target B2 bucket name |
| `B2_PREFIX` | Optional key prefix inside the B2 bucket |
| `AWS_ACCESS_KEY_ID` | B2 application key ID for S3 upload |
| `AWS_SECRET_ACCESS_KEY` | B2 application key for S3 upload |
| `CLOUDFLARE_ZONE_ID` | Cloudflare Zone ID for CDN cache purge after B2 upload |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token for CDN purge, Pages deploy, and Worker deploy |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Account ID for Pages & Worker deployments |
| `MUNDUS_CDN_URL` | Primary CDN base URL (default `https://apps.bherville.com`) |
| `MUNDUS_RELEASES_URL` | Optional explicit releases base URL |
| `MUNDUS_LEGACY_RELEASES_URL` | Optional legacy releases base URL |
| `PORTAL_TRIGGER_TOKEN` | GitLab pipeline trigger token for downstream `bherville/apps/portal` deploy |
| `GDRIVE_CLIENT_ID` | Google Drive OAuth client ID embedded via `ldflags` |
| `GDRIVE_CLIENT_SECRET` | Google Drive OAuth client secret embedded via `ldflags` |
| `B2_READ_KEY_ID` / `B2_READ_APP_KEY` | Optional read-only B2 credentials synced into `wails.json` |
| `B2_ADDON_READ_KEY_ID` / `B2_ADDON_READ_APP_KEY` | Optional addon catalog read-only B2 credentials synced into `wails.json` |
| `APPLE_CERTIFICATE_P12_BASE64` | Base64-encoded Developer ID Application `.p12` certificate (enables Gatekeeper signing) |
| `APPLE_CERTIFICATE_PASSWORD` | Password for the `.p12` certificate |
| `APPLE_NOTARY_KEY_BASE64` | Base64-encoded App Store Connect API `.p8` key (enables `notarytool` notarization) |
| `APPLE_NOTARY_KEY_ID` | App Store Connect Key ID |
| `APPLE_NOTARY_ISSUER_ID` | App Store Connect Issuer UUID |

---

## 3. Triggering a Manual Build

1. In GitHub, open **Actions -> CI/CD**.
2. Click **Run workflow**.
3. Toggle `force_desktop_build` (and optionally `deploy_ui` / `deploy_worker`) and run.
4. Download the compiled `.dmg`, `.zip`, and `mundus-cli-darwin-arm64` from the workflow run's **Artifacts** section.
