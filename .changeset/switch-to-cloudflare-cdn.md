---
"desktop-backend": patch
"core": patch
---

Switch Mundus application updates and addon downloads to Cloudflare CDN. By default, updates are now pulled directly from `https://mundus.bherville.com` without authentication. A build-time `UpdateMode` variable (configurable via CI pipeline env vars and linker flags) allows switching back to legacy `b2-direct` mode if desired. Refactored the artifact upload script to publish all standalone executables, installer packages, and `.sha256` checksums to the B2 bucket. Localized the update consent modal strings in English and German.
