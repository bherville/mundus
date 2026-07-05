---
"tools": patch
---

# Release Artifact Lifecycle & Cloudflare Cache Purging Separation

- **B2 Version Pruning**: Integrated automated version pruning in `tools/b2-upload.js` to clean up non-current (historical) object versions from the B2 bucket, preventing storage bloat from repeated binary uploads.
- **Decoupled Cache Purging**: Separated Cloudflare CDN cache purging from the B2 upload process into a standalone CI job `cloudflare-cache-purge` in `.gitlab-ci.yml`, triggered conditionally only when files are successfully uploaded.
