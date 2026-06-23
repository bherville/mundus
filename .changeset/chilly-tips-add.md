---
"mundus": patch
---

Add security scanning stage to CI pipeline

## New Features

Introduces a dedicated `security` stage to the GitLab CI pipeline that runs on all merge requests and pushes to `main`. All tools are open-source and free-tier compatible — no GitLab managed templates are used.

- **sast**: static analysis via `gosec` (Go) and `semgrep` (TypeScript/React)
- **dependency-scanning**: vulnerability checks via `govulncheck` (Go) and `pnpm audit` (Node)
- **secret-detection**: leaked credential scanning across git history via `gitleaks`
- **license-check**: dependency license validation via `go-licenses` (Go) and `license-checker` (Node)
- **binary-scanning**: post-build OSV scan against lockfiles and compiled Go binaries via `osv-scanner`
