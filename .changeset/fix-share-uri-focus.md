---
"core": patch
"desktop-backend": patch
---

fix(share): support browser normalized URIs with trailing slashes and reliable window focus

- Support browser-normalized deep links containing a trailing slash before the query string (`mundus://import/?ids=...`, `mundus://list/?ids=...`).
- Add case-insensitive scheme matching (`mundus://`, `mundus:`) for CLI args and second instance launches.
- Bring Mundus to the foreground and focus the window via `WindowSetAlwaysOnTop` toggle on second instance activation.
