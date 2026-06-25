---
"desktop-frontend": patch
"mundus": patch
---

UI Enhancements

## Changes

* The ExternalLink to open the providers Addon page is now shown as `View on ESOUI` in the AddonDetails.
* The mod [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) has been added to [libs/core/go.mod](./libs/core/go.mod).
* The API URLs used by the ESOUI provider are no longer hardcoded in multiple places.
* The URLs the UI uses to direct the user to the addon main and change log pages are no longer hardcoded and instead come from the backend.

## Removals
* Removed the redundent `Last Updated...` field in the AddonDetails since its already in the header section.
* Removed the [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) mod from the [lib/core/go.mod](./lib/core/go.mod) file as its not required in core.