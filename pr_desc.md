# Issue
Resolves #58

# Overview
This PR implements the "Resolve Unmanaged Addons" wizard to help users manually and automatically link their unmanaged addons with ESOUI. 

This implementation runs entirely in parallel with the existing "Auto-Link" functionality, ensuring that we do not alter or break the synchronous logic and backend workflows that currently power the Auto-Link button.

# Changes Made

### Backend
- **Added `AnalyzeUnmanaged`**: Created a new background function in `libs/core/manager/autolink.go` that explicitly uses a worker pool to concurrently scan the ESOUI database and generate match probabilities without mutating `mundus.json`.
- **Added `QueueAnalyzeUnmanaged`**: Added an async wrapper in `app.go` to pipe the results of the analysis straight to the frontend via the `analyze-unmanaged-complete` event.
- **Added `MatchScore` and `UnmanagedMatchTask`**: Added necessary data structures to properly encapsulate match information without relying on `DependencyResolution`.
- **Generated Wails Bindings**: Rebuilt bindings to surface the new queue commands to the React app.

### Frontend
- **State Management**: Updated `addonStore.ts` to manage `unmanagedTasks` and `isWizardOpen` state variables. Added an event listener for `analyze-unmanaged-complete` to launch the wizard when backend scans finish.
- **UI Menu**: Added a Hamburger menu to the `InstalledView.tsx` toolbar, relocating the "Resolve Matches Wizard" access point alongside the existing "Auto-Link Unmanaged" and "Import" buttons.
- **Wizard Modal**: Recreated `<LinkingWizardModal />` cleanly to consume the `unmanagedTasks` from the store. The UI breaks matches into "Confident" (ratio >= 90%, bulk linkable) and "Manual Review" tasks, allowing the user to select the best match from ESOUI and seamlessly invoke `linkUnmanagedAddon`.

# Impact
The frontend table UI updates incrementally on each successful match exactly like the standard Auto-Link, leaving the existing synchronous system completely untouched and fully functional. Users can now choose to either perform a silent bulk auto-link, or launch the interactive wizard for better control over fuzzy matching results.
