---
"tools": patch
"desktop-backend": patch
"mundus": patch
---

fix(ci): target `/releases` path prefix when purging Cloudflare CDN cache

When `cloudflare-cache-purge` ran during the release pipeline, it constructed purge URLs using `MUNDUS_CDN_URL` (`https://mundus.bherville.com`) without appending the `/releases` path prefix. As a result, Cloudflare CDN kept serving older cached release binaries (such as `MundusSetup.exe`), which caused checksum verification failures during app upgrades. This fix ensures purge URLs correctly target the `/releases` subdirectory or utilize `MUNDUS_RELEASES_URL` when provided.

Additionally, because Cloudflare caches large executable binaries (such as `MundusSetup.exe`) using Slice / Range requests, individual URL purging does not invalidate chunked range sub-keys. The purge script now executes a prefix purge (`prefixes: ["https://mundus.bherville.com/releases/"]`) before batch file purging to ensure all chunked and range variations are cleared from edge nodes.
