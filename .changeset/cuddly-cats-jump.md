---
"mundus": minor
---

Initial release of the Mundus application with automated CI/CD!

### Features
- **Application Core**: Built with Wails, Go, and React. 
- **ESOUI Integration**: Search, download, and install add-ons directly from ESOUI.
- **Local Management**: Scan and auto-link unmanaged add-ons from your local ESO directory.
- **Minion Import**: Import existing `minion.xml` configuration to seamlessly migrate your add-ons.
- **Export/Import**: Backup your add-on list to CSV/JSON format.
- **Background Queue**: Asynchronous downloading and installation system for add-ons.

### UI & UX
- Modern, responsive React+Vite frontend with views for Queue Management, Installed Addons, and Settings.
- Quick setup wizard for first-time users.

### Infrastructure
- Automated multi-platform builds for Windows (x64/ARM) and Linux (x64/ARM).
- Husky pre-push hooks to enforce changesets and ensure clean commits.
