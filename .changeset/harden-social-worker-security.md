---
"social-worker": patch
"core": patch
---

### Fixes

- **Cloudflare Access JWT Cryptographic Verification**: Implemented cryptographic RS256 signature verification against Cloudflare Access published public JWKS (`/cdn-cgi/access/certs`), preventing assertion spoofing and forged admin requests.
- **Dedicated Admin Route Prefix**: Enforced `/mundus/admin/api/` as the only valid path for admin operations, preventing any admin request from slipping past Cloudflare Access edge policies.
- **Friend Request Integrity & Abuse Mitigation**: Enforced server-side validation to verify an incoming pending request exists before allowing relationship state transitions to accepted, verified target existence and discoverability mode, added rate limiting, and prevented downgrading accepted friendships.
- **Cryptographic OTP Generation & Timing Attack Mitigation**: Switched email verification and account recovery one-time passcodes to cryptographically secure `crypto.getRandomValues` and timing-safe hash comparisons.
- **Account Recovery Hardening**: Required that account email addresses be verified (`email_verified = 1`) before dispatching account recovery OTP codes.
- **Search Scraping Prevention**: Escaped SQL wildcard characters (`%`, `_`) and required a minimum 2-character query length to prevent bulk user scraping. Removed exact email matches from public search.
- **Internal Error Masking**: Sanitized database error messages to prevent exposing internal D1 schema and engine details to clients.
- **Admin Proxy Header Sanitization**: Allowlisted forwarded HTTP headers when proxying to `pages.dev` to prevent credential leakage.
- **File Permissions Hardening**: Restricted local configuration and backup file permissions from `0644` to `0600` (`user-only`) to protect stored social tokens and player variables.
- **Security Headers**: Added `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Strict-Transport-Security` headers to Worker responses.
