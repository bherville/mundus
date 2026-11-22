---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **Unified Character & Addon Tagging**: Assign flexible custom and structured tags (such as roles, activities, crafting, or personal presets) to both your ESO characters and installed addons, with autocomplete presets and quick pill badges across roster cards and the addon library. [Help: characters#roles-environments-and-auto-switch]
- **Automatic Source Metadata Tags**: Installed and catalog addons automatically expose read-only category and library metadata tags (and author-curated Mundus Registry tags), making it effortless to search with `tag:` or filter your library without manual setup. [Help: managing-addons#addon-tags]
- **Tag-Based Profile Auto-Linking**: Configure Addon Profiles to match character tags using All or Any matching rules, preview affected characters inline, and resolve effective links without overriding manual character assignments. [Help: scopes-and-profiles#character-linking]
- **Profile Addon Tag Rules**: Define ordered Enable and Disable addon tag rules on any profile with a live match preview and opt-in character syncing to keep loadouts clean as your library grows. [Help: scopes-and-profiles#addon-tag-rules]

### Improvements

- **Bulk Tag Actions & Search Syntax**: Filter installed addons by user or source tag, toggle entire tagged groups in one click, and search both **My Addons** and **Browse** using `tag:`, `t:`, `-tag:`, `has:tags`, and `tag:none`. [Help: search-syntax#overview]
- **CLI Parity & Backup Sync**: Manage character tags, addon tags, bulk enable/disable by tag, auto-link rules, and profile addon rules from `mundus-cli`, with custom addon and character tags preserved in backups and cloud sync. [Help: cli-reference#overview]
