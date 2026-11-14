# social-worker

## 0.56.9

## 0.56.8

## 0.56.7

## 0.56.6

## 0.56.5

## 0.56.4

## 0.56.3

## 0.56.2

## 0.56.1

### Patch Changes

- Separate social profile discoverability from incoming addon sharing permissions and expose both controls in the desktop app and CLI.

## 0.56.0

## 0.55.0

## 0.54.0

## 0.53.3

## 0.53.2

## 0.53.1

## 0.53.0

### Patch Changes

- ca7cce1: Prevent character and account scope addon toggles from polluting or disabling the global scope.

## 0.52.0

## 0.51.1

## 0.51.0

## 0.50.1

## 0.50.0

### Minor Changes

- b22c036: Automatic email verification dispatch on registration, interactive web verification click endpoint, and email verification resend capability with rate limiting and cooldowns across Desktop and CLI.

## 0.49.0

### Minor Changes

- 3ed0f7b: Implement social account recovery via Resend transactional emails & 6-digit OTP, portable recovery keys (`mundus-key-v1:...`), automatic SavedVariables backup identity embedding, and 365-day handle dormancy reclamation.

## 0.48.1

## 0.48.0

## 0.47.4

## 0.47.3

### Patch Changes

- da0809b: Fix friends and blocked users list decoding bug and show blocked users empty state in Inbox and Privacy settings

## 0.47.2

## 0.47.1

### Patch Changes

- 5997eeb: fix(social): fix friend request acceptance, improve blocked users discoverability, enrich shared addon details, and rename to Inbox

## 0.47.0

### Minor Changes

- c05e3ae: Scale Cloudflare D1 indexes, optimize queries and in-memory rate limiting, and harden the database migration pipeline.

## 0.46.1

## 0.46.0

### Minor Changes

- 4763b69: Add user blocking controls across desktop/worker and provide full social feature parity in CLI.

## 0.45.1

### Patch Changes

- 0b72887: Fix social push notifications, friend request delivery, and real-time inbox state across worker, desktop backend, and frontend.

## 0.45.0

## 0.44.1

## 0.44.0

## 0.43.2

### Patch Changes

- fe29915: Enable seamless Zero Trust authentication via Cloudflare Access JWT assertion and route admin API under /mundus/admin/api

## 0.43.1

### Patch Changes

- c8cad0c: fix(social-admin): fix CSS cascade layer margin/padding override and add custom domain routing

  - Fix CSS reset by placing box-sizing and root sizing into `@layer base`, resolving the unlayered `*` rule overriding all Tailwind v4 utility padding and margins.
  - Define `@theme` font utilities and missing keyframe animations (`animate-fadeIn`, `animate-scaleIn`).
  - Add zone routes in `apps/social-worker/wrangler.toml` for `apps.bherville.com/mundus/admin*` and `apps.bherville.com/admin*`.
  - Implement transparent routing and SPA fallback in `apps/social-worker` fetch handler to proxy admin console requests from `apps.bherville.com` to the deployed Pages instance.

## 0.43.0

### Minor Changes

- 4e35191: feat(social): implement in-app addon sharing and social inbox (#70)
- 8d61fa8: feat(social-admin): add social db admin interface and API, and enforce privacy opt-outs (#72)
