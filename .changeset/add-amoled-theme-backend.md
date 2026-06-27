---
"desktop-backend": minor
---

Decouple Native Titlebar Styling

## Changes

### Window Chrome

* Updated the Go desktop application to apply native dark/light titlebar styling based on base theme configurations rather than custom theme IDs, preventing Go from needing to be aware of custom frontend theme names.
