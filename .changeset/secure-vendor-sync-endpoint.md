---
"social-worker": patch
---

### Fixes

- **Vendor Sync Endpoint Security**: Restricted `/mundus/api/v1/vendors/sync` to authenticated administrators using Cloudflare Access assertions (`CF_ACCESS_AUD`) or valid `ADMIN_API_TOKEN` bearer credentials. Enforced strict HTTP `GET`/`HEAD` method filtering on public vendor feeds.
