# desktop-backend

## 0.30.3

### Patch Changes

- 810d0dd: Google Auth Fix

  ## Fixes
  - The application now correctly gets the Google Drive Client ID and Client Secret from environment variables.

  ## Claen Up
  - Removed unneeded local files

## 0.30.2

### Patch Changes

- 036e40e: Add optional integration with the Ubuntu/Gnome notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.
- fa63736: Add optional integration with the Windows notifications system. Adds a configuration toggle 'Enable Desktop Notifications' to general settings, which triggers OS-level toast notifications upon the completion or failure of background tasks.

## 0.30.1

### Patch Changes

- 655e4c2: Add 'Recently Installed' sort option for addons, tracking the local installation timestamp. Also ensure that metadata updates preserve this field, populating it from directory modification times (or current timestamp as fallback) if not already set.

## 0.30.0

## 0.29.2

### Patch Changes

- 8a191c9: Fix the `"invalid ESOUI URL or ID"` error when downloading or updating internal addons with provider-prefixed IDs (like `mundus:profiler`) by centralizing and generalizing the ID extraction logic.

## 0.29.1

## 0.29.0

## 0.28.5

## 0.28.4

### Patch Changes

- d175e0c: Add category dropdown search, resolve category names on backend, and redesign Downloads page into a browse-first Browse Addons page:
  - Expose `GetCategories()` on provider and manager interface.
  - Implement fetching and caching `/categorylist.json` in ESOUI client.
  - Map category IDs to titles on the backend, including conflict addon categories.
  - Dynamically resolve category IDs to titles when loading installed addons in `ListInstalled()`.
  - Expose `GetCategories()` in desktop app backend.
  - Expose new `BrowseAddons(category string)` endpoint in desktop app backend to retrieve the full addon catalog by category.
  - Redesign the frontend downloads view into `BrowseView.tsx` with:
    - Browse-first Empty/Landing state.
    - Interactive category pills quick-filters.
    - Infinite scroll client-side pagination using `IntersectionObserver`.
    - Sort dropdown options (Recently Updated, Name A-Z, Z-A, Author).
    - Collapsible direct install URL/ID input container.
  - Update Sidebar navigation to reference Browse and change the icon to Compass.
  - Cleanly rename the frontend route from `downloads` to `browse`.
  - Point EmptyState instructions on InstalledView to the Browse tab.
- f06defa: - Fix description parsing for addons where the description is missing in `filelist.json` by fetching the full details metadata when opening the AddonDetailsModal.
  - Added `enableAutocomplete` prop to `AutocompleteSearch` and disabled it in `BrowseView`.

## 0.28.3

## 0.28.2

## 0.28.1

### Patch Changes

- 0551f90: API Contract & Queuing enhancements

  ## Changes

  ### Core Library (Queue)
  - Added task types for Remove, Reinstall, ImportAddons, Backup, and Profile operations.

  ### Desktop Backend
  - Replaced synchronous methods (InstallAddon, InstallFromURL, RemoveAddon, RemoveAddons, ReinstallAddon, CreateBackup, RestoreBackup, DeleteBackup, SaveProfile, ApplyProfile, DeleteProfile) with queued asynchronous alternatives.
  - Removed deprecated AutoLinkUnmanaged method.
  - Updated minion import process to use addon manager directly instead of synchronous app method.

  ### Desktop Frontend
  - Updated `addonStore`, `backupStore`, and `profileStore` to route mutating operations through the background queue.
  - Added queue-task-finished listener to `backupStore` and `profileStore` to automatically refresh list views upon operation completion.
  - Preserved card-level loading spinners and page loading states by setting and clearing `isInstalling` and `isOperating` / `loading` states dynamically relative to queue lifecycles.
  - Refactored 17 untyped `(window as any).go` and `(window as any).runtime` calls across `addonStore`, `App.tsx`, `AboutView.tsx`, `GeneralSettings.tsx`, and `AddonDetailsModal.tsx` to use typed Wails-generated TS bindings, securing type safety for IPC calls.
  - Removed redundant `isLoading: true` blocking page loaders on frontend actions (`updateAll`, `ignoreUpdate`, `setAddonEnabled`) to match the non-blocking background queue behavior.

## 0.28.0

### Minor Changes

- 48cf464: Decouple Native Titlebar Styling

  ## Changes

  ### Window Chrome
  - Updated the Go desktop application to apply native dark/light titlebar styling based on base theme configurations rather than custom theme IDs, preventing Go from needing to be aware of custom frontend theme names.

### Patch Changes

- 230a079: Release Change Log

  ## Changes

  ### Release Notes
  - Each of the projects changes to their CHANGELOG.md are now collected and presented in the description of the notes in the SCM.
