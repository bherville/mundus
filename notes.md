### Patch Changes

- Initial tracking via changesets.

- 7c74229: Deduplicate and clean up release notes generation for GitLab releases. The release notes extraction script (`tools/extract-release-notes.js`) now aggregates changes by category (Major/Minor/Patch) and deduplicates identical entries across workspace packages, preventing duplicate notes from being published when multiple packages are version-bumped together.