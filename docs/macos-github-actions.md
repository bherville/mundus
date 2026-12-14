# macOS (Apple Silicon) Release Builds via Public GitHub Actions

Mundus uses a **public GitHub mirror repository** with GitHub Actions (`macos-15` Apple Silicon runners) to build native `darwin/arm64` `.dmg`, `.zip`, and `mundus-cli` releases for free with unlimited public-repo minutes, then publishes them alongside the Linux and Windows releases produced by GitLab CI.

---

## 1. Create the Public GitHub Mirror Repository

1. Create a **public** repository on GitHub (for example `https://github.com/bherville/mundus`).
2. Ensure **GitHub Actions** is enabled on the repository (`Settings -> Actions -> General -> Allow all actions and reusable workflows`).

---

## 2. Automated Clean-Snapshot Mirroring from GitLab CI

Because GitLab's git history contains a legacy >100 MB `gitleaks-report.json` blob that GitHub's `GH001` pre-receive hook rejects on full-history push mirrors, Mundus uses the **`sync-github-mirror`** job in `.gitlab-ci.yml` (`tools/sync-github-mirror.sh`) instead of GitLab's built-in push mirror:

1. On every MR and `main` desktop pipeline, **`package-desktop: [darwin-arm64]`** runs in the GitLab `build` stage alongside `package-desktop: [linux-amd64]` and `package-desktop: [windows-amd64]` (`allow_failure: true`). It pushes an ephemeral `ci/build-<pipeline_id>` snapshot to `bherville/mundus`, waits for `.github/workflows/build-macos.yml` on `macos-15` to build and package the macOS artifacts, logs the clickable GitHub run URL, and posts a `macos-github-actions` commit status back to GitLab.
2. On `main` releases, `sync-github-mirror` in the `release` stage exports a clean snapshot of `origin/main` (omitting `gitleaks-report.json` and any large generated binaries) onto `bherville/mundus` `main` and pushes the new `v*` release tag, which triggers `.github/workflows/build-macos.yml` to publish `.dmg`/`.zip`/CLI assets to GitHub Releases, Backblaze B2 (`latest-version.json` manifest merge), Cloudflare CDN purge, and GitLab Releases.
3. It authenticates using the protected, masked GitLab project CI variable **`GITHUB_MIRROR_SSH_KEY_B64`** (base64-encoded SSH private key matching the **GitLab CI Snapshot Mirror** write deploy key on `github.com/bherville/mundus`).
4. *Note on editing `.github/workflows/*.yml`*: GitHub blocks OAuth-created deploy keys without the `workflow` scope from modifying `.github/workflows/*`. If you update `.github/workflows/build-macos.yml`, either run `gh auth refresh -s workflow` and re-add the deploy key, or push the snapshot once from your personal SSH key.

---

## 3. Configure GitHub Actions Repository Secrets

In the GitHub mirror repository, go to **Settings -> Secrets and variables -> Actions**.

All secrets below are **optional** — without them, the workflow still builds, ad-hoc signs, and uploads the `.dmg`, `.zip`, and CLI artifacts to the workflow run and GitHub Releases. Add the secrets you want for full distribution parity:

| Secret | Purpose |
|---|---|
| `B2_ENDPOINT` | Backblaze B2 S3-compatible endpoint (e.g. `https://s3.us-west-004.backblazeb2.com`) |
| `B2_REGION` | Backblaze B2 region (default `us-west-004`) |
| `B2_BUCKET_NAME` | Target B2 bucket name (e.g. `mundus-releases`) |
| `B2_PREFIX` | Optional key prefix inside the B2 bucket |
| `AWS_ACCESS_KEY_ID` | B2 application key ID for S3 upload |
| `AWS_SECRET_ACCESS_KEY` | B2 application key for S3 upload |
| `CLOUDFLARE_ZONE_ID` | Cloudflare Zone ID for CDN cache purge after B2 upload |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token with `Cache Purge` permission |
| `MUNDUS_CDN_URL` | Primary CDN base URL (default `https://apps.bherville.com`) |
| `MUNDUS_RELEASES_URL` | Optional explicit releases base URL |
| `MUNDUS_LEGACY_RELEASES_URL` | Optional legacy releases base URL |
| `GITLAB_TOKEN` | GitLab Personal/Project Access Token (`api` scope) to attach macOS assets to the GitLab Release |
| `GDRIVE_CLIENT_ID` | Google Drive OAuth client ID embedded via `ldflags` |
| `GDRIVE_CLIENT_SECRET` | Google Drive OAuth client secret embedded via `ldflags` |
| `B2_READ_KEY_ID` / `B2_READ_APP_KEY` | Optional read-only B2 credentials synced into `wails.json` |
| `B2_ADDON_READ_KEY_ID` / `B2_ADDON_READ_APP_KEY` | Optional addon catalog read-only B2 credentials synced into `wails.json` |
| `APPLE_CERTIFICATE_P12_BASE64` | Base64-encoded Developer ID Application `.p12` certificate (enables Gatekeeper signing) |
| `APPLE_CERTIFICATE_PASSWORD` | Password for the `.p12` certificate |
| `APPLE_NOTARY_KEY_BASE64` | Base64-encoded App Store Connect API `.p8` key (enables `notarytool` notarization) |
| `APPLE_NOTARY_KEY_ID` | App Store Connect Key ID |
| `APPLE_NOTARY_ISSUER_ID` | App Store Connect Issuer UUID |

If your GitLab project path differs from `bherville/apps/mundus`, set the repository variable `GITLAB_PROJECT_PATH` under **Settings -> Secrets and variables -> Actions -> Variables**.

---

## 4. Triggering a Manual Test Build

Before cutting a release tag, you can verify the macOS build on demand:

1. In GitHub, open **Actions -> Build macOS (Apple Silicon)**.
2. Click **Run workflow**.
3. Choose `arch` (`arm64` or `universal`) and keep `publish_release` as `false` for a dry run.
4. Download the compiled `.dmg`, `.zip`, and `mundus-cli-darwin-arm64` from the workflow run's **Artifacts** section.
