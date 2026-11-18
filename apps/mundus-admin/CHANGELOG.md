# mundus-admin

## 0.3.2

### Patch Changes

### Improvements

- **Mundus Admin & Worker Branding**: Renamed the `social-admin` and `social-worker` workspace packages to `mundus-admin` and `mundus-worker` and aligned remaining admin console labels with Mundus Administration.

## 0.3.1

### Patch Changes

### Improvements

- **Unified Bherville Apps Design System**: Aligned the Public Weekly Vendors site (`/mundus/vendors/`), Mundus Admin Console (`/mundus/admin/`), standalone Mundus web landing page, and email verification screen with the `apps.bherville.com` obsidian, gold, and cyan glassmorphism theme and floating pill navigation.
- **Weekly Vendors Hero & Card Polish**: Added live Weekend and Tuesday Reset countdown status cards, quality-accented item cards, and streamlined filter controls on `/mundus/vendors/`.
- **Mundus Admin Console Polish**: Unified admin branding to **Mundus Admin**, added a mobile navigation drawer, and added a Weekly Vendor Rests overview banner on the admin Dashboard.

## 0.3.0

### Minor Changes

### Features

- **Weekly Vendor Rests Admin Tab**: Added a dedicated **Vendors** tab to Mundus Admin so administrators can inspect current and historical vendor rotations, filter past cycles, refresh inventory, re-seed baseline history, and run scoped purges with confirmation.
- **Data Source Controls & Audit Log**: Added a Data Sources panel to inspect vendor scrapers, view recent run statuses and errors, toggle individual sources on or off, trigger per-source refreshes, and review vendor admin audit logs.

## 0.2.0

### Minor Changes

### Features

- **Weekly Vendor Rests Admin Tab**: Added a dedicated **Vendors** tab to Mundus Admin so administrators can inspect current and historical vendor rotations, filter past cycles, refresh inventory, re-seed baseline history, and run scoped purges with confirmation.
- **Data Source Controls & Audit Log**: Added a Data Sources panel to inspect vendor scrapers, view recent run statuses and errors, toggle individual sources on or off, trigger per-source refreshes, and review vendor admin audit logs.

## 0.1.2

### Patch Changes

- fe29915: Enable seamless Zero Trust authentication via Cloudflare Access JWT assertion and route admin API under /mundus/admin/api

## 0.1.1

### Patch Changes

- c8cad0c: fix(social-admin): fix CSS cascade layer margin/padding override and add custom domain routing

  - Fix CSS reset by placing box-sizing and root sizing into `@layer base`, resolving the unlayered `*` rule overriding all Tailwind v4 utility padding and margins.
  - Define `@theme` font utilities and missing keyframe animations (`animate-fadeIn`, `animate-scaleIn`).
  - Add zone routes in `apps/social-worker/wrangler.toml` for `apps.bherville.com/mundus/admin*` and `apps.bherville.com/admin*`.
  - Implement transparent routing and SPA fallback in `apps/social-worker` fetch handler to proxy admin console requests from `apps.bherville.com` to the deployed Pages instance.
