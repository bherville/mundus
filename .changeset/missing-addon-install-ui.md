---
"desktop-frontend": patch
---

Missing Addon Install UI enhancements

## Changes

### Desktop Frontend
* Centralized dependency resolution modal state and actions in `addonStore`.
* Replaced the inline dependency resolver widget with the shared global `DependencyConfirmModal` rendered at `App` level.
* Enhanced `DependencyConfirmModal` to support single-dependency and bulk-dependency resolution, as well as search functionality within the modal itself (using the keyword-based `SearchAddons` API for full catalog search).
* Unified the "Resolve Missing Dependencies" flow in `InstalledView` into the shared modal component.
* Fixed the `AutocompleteSearch` library suggestion format to disable the query prefix tagging system when `showSyntaxes` is set to `false`.
* Simplified `DownloadsView` to delegate install dependency flow to the store.
* Conditionally rendered modal actions ("Install Only" / "Install with Dependencies" vs "Confirm & Install") depending on whether the flow is a parent addon installation or standalone library resolution.
* Enabled manual URL or ID submission inside the dependency resolution search block via `AddonUrlInput`.
* Added instant matching/resolution for local installed addons within the dependency search handler, preventing premature warning messages when selecting already installed libraries.
* Fixed `AutocompleteSearch` inside `DependencyConfirmModal` by passing an empty array to the `installed` prop to hide local/misleading suggestions in the manual search block.
* Fixed nested HTML form elements inside `DependencyConfirmModal` by wrapping the autocomplete search in its own form sibling to `AddonUrlInput` (using `div` as the outer container), preventing buggy page reloads/app resets when clicking the "Link" button.
* Highlighted uninstalled dependencies in red with a `(Missing)` label in the `Depends On` list under `AddonCard`.
* Fixed the per-card missing dependency list in `InstalledView` to use the normalization-aware `isDependencySatisfied()` helper.
