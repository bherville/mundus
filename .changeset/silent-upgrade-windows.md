---
"desktop-backend": patch
---

Added support for silent background auto-upgrades on Windows by passing the `/S` flag to `MundusSetup.exe` and implementing a `/RUN` flag in the NSIS installer to automatically restart the application after installation.
