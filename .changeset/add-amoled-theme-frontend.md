---
"desktop-frontend": minor
---

Implement Custom Theme Engine & Midnight Theme

## Changes

### Theme Engine

* Created a dynamic `ThemeEngine` in the React frontend to allow injection of theme color variables.
* Added a new "Midnight" dark theme option in the settings.
* Refactored the theme engine registry to store configurations as a flat array, eliminating key-ID duplication.
* Decoupled the backend by resolving theme selections to a base OS theme ('dark' or 'light') before sending window styling updates.
