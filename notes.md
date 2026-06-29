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