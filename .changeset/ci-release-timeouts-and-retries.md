---
"mundus": patch
"tools": patch
---

### Improvements

- **Release Automation**: Added connection, socket, and request timeouts alongside exponential backoff stream retries to B2 release artifact uploads, ensuring stalled TCP streams fail fast and retry cleanly without timing out the pipeline runner.
- **Continuous Integration**: Added automatic job retry directives for runner timeouts to release and build jobs, and hardened release job retries to be idempotent when version bumps were previously pushed to remote.
