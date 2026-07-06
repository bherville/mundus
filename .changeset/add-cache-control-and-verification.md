---
"tools": patch
---

fix(ci): improve Cloudflare CDN cache purging and set explicit cache-control headers on upload.

- Added a post-purge verification step to `cloudflare-purge.js` with a zone-wide `purge_everything` fallback.
- Added explicit `Cache-Control` metadata (with short max-age/s-maxage TTLs) in `b2-upload.js` to override B2's default 24h caching on the edge.
