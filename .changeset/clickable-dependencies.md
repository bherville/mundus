---
"mundus": patch
"desktop-frontend": patch
---

Added clickable dependency lists in the UI:
- Converted "Depends On" and "Required By" addon lists within the `AddonCard` dependency visualization into interactive, clickable buttons.
- Clicking a dependency resolves it: if it is already installed, it instantly opens the `AddonDetailsModal`. If it is not installed, it queries the ESOUI catalog to resolve the ID, fetches the details, and shows them inside the `AddonDetailsModal`, using `toast.promise` to provide smooth loading and error states.

Fixed external links in Addon Details Modal:
- Corrected the construction of `url` and `changelog_url` in the ESOUI provider backend (`models.go`) to prevent malformed URLs (e.g. `.htmll#changelog`).
- Added frontend fallback URLs in `AddonDetailsModal` and `AddonCard` for older/unmanaged addon metadata where backend links might not be present.
- Updated `ReactMarkdown` link rendering to intercept and open external links using Wails' `openBrowserURL` instead of having them do nothing inside the embedded webview.
