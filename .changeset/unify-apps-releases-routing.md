---
"core": minor
"desktop-backend": minor
"web": minor
"tools": minor
---

feat(cdn): update releases and addons endpoints to apps.bherville.com

- Set default Cloudflare releases base URL to `https://apps.bherville.com/mundus`
- Set default Cloudflare addons base URL to `https://apps.bherville.com/mundus-addons`
- Added legacy fallback support to updater and addons client for `mundus.bherville.com`
- Updated marketing/landing UI (`apps/web`) links to point to `apps.bherville.com/mundus-addons`
- Updated `tools/cloudflare-purge.js` to purge both primary (`apps.bherville.com/mundus`) and legacy (`mundus.bherville.com/releases`) cache prefixes and files
- Added direct worker Cache API invalidation via `Cache-Control: no-cache` requests
- Configured CI variables in `.gitlab-ci.yml` pointing to `https://apps.bherville.com`
