---
"desktop-backend": minor
"desktop-frontend": minor
---

Implemented a comprehensive Creator & Author discovery system:
- Added "Follow Creator" capability to persist followed authors locally and in backups.
- Added `author:<name>` and `following:true` advanced search bar syntaxes with live autocomplete suggestions.
- Implemented sorting by author name (A-Z and Z-A) in Browse and Installed views.
- Created a rich **Author Details Modal** to view author stats, provider badges, follow/unfollow actions, and unified/linked author addon profiles.
- Integrated cross-provider author identity linking to unify profiles from multiple addon providers.
