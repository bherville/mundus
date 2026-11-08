# Changesets in Mundus

Mundus uses Changesets (`.changeset/*.md`) to power automated version bumps, GitLab releases, and the in-app **What's New** dialog. Changelogs are read directly by Elder Scrolls Online players, so all entries must be user-focused and well-structured.

See **Section 6 of `AGENTS.md`** for mandatory authoring guidelines.

## Quick Template

```markdown
---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
---

### Features

- **Social Sharing**: Share addon profiles and backup snapshots with friends directly in Mundus. [Help: social-sharing#overview]

### Improvements

- **Addon Search**: Instant results with fuzzy search filtering across all installed addons.

### Fixes

- **Backup Restoration**: Resolved an issue where addon settings files with UTF-16 encoding could fail to restore properly.
```

## Writing Rules

1. **User-Centric**: Describe benefits to the player, not internal implementation details (avoid `feat(core):`, `refactor:`, etc.).
2. **Categories**: Group bullets under `### Features`, `### Improvements`, `### Fixes`, or `### Documentation & Help`.
3. **Bold Prefix**: Start every bullet with `- **Topic or Feature Name**: Summary`.
4. **Help Center Deep Links**: Optionally append `[Help: <topicId>]` to display a clickable guide trigger in the What's New dialog.
5. **No Git Commit SHAs**: Commit hashes are automatically omitted by our custom changelog generator (`tools/changeset-formatter.js`).
