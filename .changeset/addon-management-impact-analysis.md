---
"desktop-frontend": minor
---

Add the ability to enable and disable addons directly from the Impact Analysis screen. 

Key changes:
- Created a reusable `ToggleSwitch` component in `UIComponents` and refactored the inline toggle switch in `AddonCard` to use it.
- Replaced the static "Yes" / "No" text in the "Enabled" column of the Impact Analysis addon table with the interactive `ToggleSwitch`.
- Enabled clicking on an addon row in the Impact Analysis screen to open the `AddonDetailsModal` for that addon, while using `e.stopPropagation()` in the toggle switch's callback to prevent launching the modal when toggling.
- Added unit tests for the new `ToggleSwitch` component in `UIComponents.test.tsx`.
