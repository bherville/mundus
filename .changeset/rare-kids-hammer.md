---
"desktop-frontend": patch
---

UI Enhancements

## Changes

* The ExternalLink to open the providers Addon page is now shown as `View on ESOUI` in the AddonDetails.
* The mod [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) has been added to [libs/core/go.mod](./libs/core/go.mod).
* Removed the redundent `Last Updated...` field in the AddonDetails since its already in the header section.
* Removed the [goversioninfo](https://github.com/josephspurrier/goversioninfo/cmd/goversioninfo) mod from the [lib/core/go.mod](./lib/core/go.mod) file as its not required in core.