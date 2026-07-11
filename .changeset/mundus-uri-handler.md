---
"core": patch
"cli": patch
"desktop-backend": patch
"desktop-frontend": patch
---

Added support for custom URL protocol scheme `mundus://` to handle direct addon installations from the web application:
- Implemented a cross-platform `protocol` package in `core` that registers the `mundus://` protocol handler in the OS (Windows Registry for current user under HKCU; XDG desktop handler and MIME association for Linux).
- Enabled `SingleInstanceLock` in the Wails desktop backend to handle subsequent scheme invocations by unminimizing/showing the running instance and forwarding deep links via Wails events.
- Added a `protocol` command group to `mundus-cli` for scriptable manual registration and unregistration.
- Updated the React desktop frontend to handle both startup launch URIs and runtime `mundus-uri` events, resolving dependencies and initiating addon installations automatically.
- Upgraded Wails to v2.13.0 across core and desktop backend to align with the latest CLI version.
