---
"desktop-frontend": minor
"core": patch
"desktop-backend": patch
---

Add background queue status tracking for addon upgrades, display provider badges, and refine changelog URL parsing.
- Support `Upgrading` and `Queued` badge and action button states in the addon list when download/reinstall tasks are running.
- Add reusable `ProviderBadge` to display the addon provider (e.g. `Mundus`, `ESOUI`) in the card and details views.
- Restrict external changelog links from being displayed for private bucket providers.
- Improve changelog parser to support changesets-formatted markdown and fallback versions cleanly.
