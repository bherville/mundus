---
"mundus": patch
---

Fix binaries shipping one version behind the release tag. The CI build jobs
silently fell back to the pre-bump `package.json` version whenever the
`determine-version` dotenv artifact was missing. Builds now resolve the
effective release version via `tools/resolve-version.sh`, which applies any
pending changesets (without mutating the working tree) so the embedded
`wails.json` `productVersion` matches the version the release job tags.
