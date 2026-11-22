---
"@mundus/web-auth": patch
---

### Fixes

- **Web Sign-In Session Detection**: Fixed an issue where the **Sign In** button remained visible after signing in on `apps.bherville.com/mundus/` and `apps.bherville.com/mundus/vendors/` because the web client expected a nested session response wrapper instead of the top-level `/mundus/api/v1/account/session` payload.
