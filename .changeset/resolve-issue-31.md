---
"mundus": minor
---

### ✨ Feature: Migrated Release Pipeline to Changesets

We have completely overhauled our release notes and versioning pipeline, migrating away from `semantic-release` to **Changesets**. 

**Why the change?**
Previously, our release notes were automatically generated directly from developer commit messages. While this provided technical accuracy, it resulted in "ugly", jargon-heavy changelogs that failed to tell the story of what a feature actually accomplishes for the end-user. 

By migrating to Changesets, we have decoupled our git commit history from our release notes. Developers are now prompted to write human-readable, detailed summaries (like this one!) whenever a feature is completed, which are then compiled into the final `CHANGELOG.md`.

**Pipeline Improvements:**
- Refactored `.gitlab-ci.yml` to support a two-stage release flow: consuming changesets via an automated Version Bump, and then publishing the release natively with the GitLab CLI.
- Rewrote the B2 binary upload script (`tools/b2-upload.js`) to operate independently of semantic-release plugins.
- Implemented a Husky `pre-push` hook that explicitly requires developers to document their changes with a changeset before pushing code to the remote repository.

### 🐛 Bug Fix: Universal Search `is:lib` Helper
- Fixed an issue where the `is:lib` (and `is:dependency`) universal search filter was failing to trigger due to trailing whitespaces in the search input query. 
- Added the `is:lib` syntax to the `AutocompleteSearch` dropdown and the Advanced Search help popover so users are aware of the filter's existence.

### 🐛 Bug Fix: Manual ESOUI URL Extraction
- Resolved an issue in the Linking Wizard that caused manual installations to fail with the error: *"Could not find addon ID in the URL."*
- The wizard now uses robust regex extraction logic, allowing you to manually link or install addons using standard ESOUI URLs (containing `infoXXXX`), ID-parameterized URLs (`id=XXXX`), or just the raw numerical ID.
