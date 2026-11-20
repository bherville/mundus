# Mundus Agent & Engineering Steering Guidelines (`AGENTS.md`)

This document defines mandatory architectural and engineering standards for all AI agents and contributors working in the Mundus repository. These rules are automatically loaded into agent context and must be followed whenever planning, implementing, or reviewing changes.

---

## 0. Issue Plan Discovery & Implementation Baseline

Before planning or implementing work for any GitLab issue or work item:

1. **Check for AI Bot Plan Attachments**:
   - Inspect the target issue's description, comments/notes, and file uploads (e.g. via `glab issue view <id> --comments` and `glab api "projects/<project>/issues/<id>/notes"`) for our AI bot's implementation plan attachment (such as `PLAN-issue-<id>.md`).
   - Download/read the attached raw Markdown plan file directly (e.g. via `glab api "projects/<project>/uploads/<hash>/PLAN-issue-<id>.md"`) rather than relying only on truncated comment previews.
2. **Use the Plan as the Implementation Baseline**:
   - Treat the attached plan as the base specification for architecture, affected files, core/desktop/CLI parity, tests, help documentation, and changesets.
   - Verify all referenced files, symbols, and branch state against the latest `origin/main` codebase before editing, adapting only where needed to fit the current code or fill in truncated/missing details while preserving the plan's design and safety guarantees.

---

## 1. Privacy Framework & Outbound Network Governance

Mundus is built with a strict, defense-in-depth **Privacy Framework**. No feature may perform undocumented or unguarded external network requests.

### Backend Requirements (`libs/core/privacy`, `libs/core/store`, `apps/desktop`)

1. **Service Registration**:
   - Every external network capability or third-party integration must be registered with a unique `ServiceID` in [`libs/core/privacy/registry.go`](libs/core/privacy/registry.go) (`allRegisteredServices`), specifying its `ConfigKey`, `Category`, `DefaultBool`, `Endpoints`, and i18n keys.
2. **Configuration & Policy Wiring**:
   - Add the corresponding boolean configuration field to `store.Config` in [`libs/core/store/config.go`](libs/core/store/config.go) with `json:"<config_key>"` and `mapstructure:"<config_key>"` tags matching `ServiceDefinition.ConfigKey`.
   - `privacy.IsEnabled(...)` and `privacy.ApplyStructDefaults(...)` ([`libs/core/privacy/policy.go`](libs/core/privacy/policy.go)) automatically resolve fields by their `ConfigKey` struct tags.
3. **Transport-Level Enforcement**:
   - Never use an unguarded `http.DefaultClient`, `http.Get`, `http.Post`, or `http.DefaultTransport` for privacy-governed services (enforced by `TestAST_NoUnguardedHTTPCallsInCore` in [`libs/core/privacy/policy_test.go`](libs/core/privacy/policy_test.go)).
   - Always wrap the service's HTTP transport with `privacy.NewGuardedTransport(baseTransport, storer, serviceID)` so that if a user opts out, any outbound HTTP request is deterministically blocked at the transport layer (`privacy.ErrServiceOptedOut`).
4. **Application & RPC Guards**:
   - In [`apps/desktop/app.go`](apps/desktop/app.go), check `privacy.RequireEnabled(cfg, serviceID)` before executing service operations or starting background streams/pollers.
   - When a user disables a privacy service in Settings, immediately stop any active background connections (e.g., WebSockets/SSE streams or update pollers).

### Frontend Requirements (`apps/desktop/frontend/src/privacy`)

1. **Frontend Registry Parity**:
   - Keep [`apps/desktop/frontend/src/privacy/registry.ts`](apps/desktop/frontend/src/privacy/registry.ts) (`PRIVACY_SERVICES` and `PRIVACY_CATEGORIES`) in sync with the Go backend registry, including endpoint patterns and `subControl` definitions (enforced by `TestRegistry_FrontendParity` in [`libs/core/privacy/policy_test.go`](libs/core/privacy/policy_test.go) and `TestConfig_PrivacyServicesReflectionParity` in [`libs/core/store/store_test.go`](libs/core/store/store_test.go)).
2. **UI Gating**:
   - Wrap feature entry points with `<PrivacyGate serviceId="...">` ([`PrivacyGate.tsx`](apps/desktop/frontend/src/privacy/PrivacyGate.tsx)) or check `usePrivacyService(serviceId)` / `isPrivacyServiceEnabled(config, serviceId)` so disabled features gracefully hide or display an opt-in prompt.

---

## 2. User-Facing Privacy Controls for New Features

Whenever a new feature is introduced that involves external communication, user discovery, sharing, or third-party content, you **must** evaluate and implement user-facing privacy controls:

1. **Settings & Onboarding Visibility**:
   - Expose clear toggle controls and endpoint disclosures in [`PrivacyControls.tsx`](apps/desktop/frontend/src/components/privacy/PrivacyControls.tsx) (used in both the first-run Onboarding Wizard and `Settings -> Privacy`).
2. **Upgrade Consent for New Services**:
   - Every privacy-governed service registered in `registry.go` and `registry.ts` is automatically tracked in `acknowledged_privacy_services`; any service ID not yet acknowledged by an upgrading user triggers [`PrivacyFeatureModal`](apps/desktop/frontend/src/components/privacy/PrivacyFeatureModal.tsx) (`UnacknowledgedServices`) so they can review and opt in or out before using it.
   - Whenever adding a new service (especially with `subControl` or `subControls`), verify that `PrivacyFeatureModal`, `settingsStore`, and `OnboardingHost` persist every service toggle and sub-control key, keep the footer action reachable on small/scaled viewports (`min-h-0` on scrollable flex containers), and remain testable across save-success and save-failure paths.
3. **Granular Safety & Interpersonal Controls**:
   - If a feature involves user-to-user interaction or discoverability (such as Social Sharing), always provide granular user controls:
     - **Visibility Modes**: Allow users to control their discoverability (e.g., `public`, `friends_only`, `private`).
     - **Abuse Mitigation**: Expose block/unblock capabilities at every interaction point (e.g., incoming requests, shared item notifications, and a dedicated Blocked Users management list in Settings and drawers).
4. **Startup Modals, Overlay Stacking & Non-Trapping Persistence**:
   - **Never mount competing blocking overlays concurrently**: Route startup/upgrade modals through [`OnboardingHost.tsx`](apps/desktop/frontend/src/onboarding/OnboardingHost.tsx) and gate [`WhatsNewModal`](apps/desktop/frontend/src/components/WhatsNewModal.tsx) / standalone prompts in [`App.tsx`](apps/desktop/frontend/src/App.tsx) so they only open when no onboarding flow is active (`!activeOnboardingFlowId`).
   - **Avoid Headless UI `<Dialog>` `inert` deadlocks**: Headless UI `<Dialog>` portals to `document.body` and marks `#root` `inert`. Never leave a non-`<Dialog>` `#root` overlay (such as `PrivacyFeatureModal`, `HelpDrawer`, or `StartPagePromptModal`) active at the same time as an open `<Dialog>`.
   - **Never swallow save errors or trap users**: Blocking modals must never call `onComplete()` or show success toasts if `settingsStore.updateConfig()` fails. Always propagate or surface persistence errors inline with Retry and a privacy-safe session-only defer fallback (using session prompt suppression, never faking persistent acknowledgment).
   - **Serialize config saves & protect against focus-refresh races**: Use `settingsStore.updateConfig()` (which serializes writes and guards `fetchConfig()` against clobbering in-flight saves) and never invoke async flow completions directly inside a React render body.

---

## 3. CLI & Desktop Feature Parity (`apps/cli`)

Mundus maintains both a Wails Desktop application (`apps/desktop`) and a command-line interface (`apps/cli` / `mundus-cli`).

1. **Shared Core Architecture**:
   - All domain models, business logic, storage, privacy guards, and API clients **must** reside in `libs/core/...` rather than inside `apps/desktop`.
2. **Parity Requirement**:
   - Whenever a new feature, workflow, or management action is added to the Desktop UI (e.g., addon management, backups, contexts/profiles, URL sharing, social sharing, friend management, or user blocking), implement corresponding CLI commands in [`apps/cli/internal/cli/`](apps/cli/internal/cli/) whenever applicable to a CLI workflow.
3. **CLI Implementation Conventions**:
   - Wire shared managers and `privacy.NewGuardedTransport`-wrapped clients in [`apps/cli/internal/cli/context.go`](apps/cli/internal/cli/context.go).
   - Format command output using `Print(data, headers, rows)` and `PrintError(err)` ([`apps/cli/internal/cli/output.go`](apps/cli/internal/cli/output.go)) to support `--output table|json|yaml|csv` and write to `OutWriter` / `ErrWriter`.
   - Add unit and integration tests in `apps/cli/internal/cli/*_test.go` verifying both normal operation and privacy opt-out enforcement.

---

## 4. Help & User Documentation (`apps/desktop/frontend/src/help`)

Mundus includes an in-app Help Center and contextual help drawer (`<HelpDrawer />` & `<HelpButton topicId="..." />`) backed by Markdown guides in [`apps/desktop/frontend/src/help/content/`](apps/desktop/frontend/src/help/content/). User documentation is a first-class engineering requirement:

1. **Mandatory Feature Documentation**:
   - Every new user-facing feature, workflow, setting, or CLI command **must** include new or updated help documentation in `apps/desktop/frontend/src/help/content/*.md` with complete frontmatter (`id`, `title`, `category`, `summary`, `tags`, `relatedViews`, `order`).
   - Any modification to an existing feature's behavior, UI workflow, or configuration must update the corresponding help guide(s) in the same merge request.
2. **Contextual Help Triggers (`<HelpButton />`)**:
   - Complex UI surfaces, modals, and settings sections must include a `<HelpButton topicId="<article-id>#<section-anchor>" />` trigger linking directly to the relevant guide section.
   - All `topicId` references are validated in CI (`helpValidation.test.tsx`); broken article IDs or missing section anchors fail the test suite.
3. **Automated Reference Synchronization (`pnpm sync:help`)**:
   - Whenever you add or modify CLI commands/flags (`apps/cli/internal/cli/`), Privacy Services (`libs/core/privacy/registry.go`), or Search filter tags (`libs/core/search/search.go`), run `pnpm sync:help` (`go run ./apps/cli/cmd/docgen`) to regenerate `cli-reference.md`, `privacy-and-security.md`, and `search-syntax.md`.

---

## 5. Definition of Done Checklist

Before considering any feature or bugfix complete:

- [ ] **Privacy Check**: Are all new external endpoints registered in `libs/core/privacy/registry.go` and `apps/desktop/frontend/src/privacy/registry.ts`, and guarded by `privacy.NewGuardedTransport`?
- [ ] **User Control Check**: Can the user configure, opt out of, or restrict the feature in `Settings -> Privacy` (`PrivacyControls.tsx`)?
- [ ] **Startup Modal & Non-Trapping Check**: If adding a new privacy service or startup/upgrade modal, is it sequenced cleanly via `OnboardingHost` / `!activeOnboardingFlowId` (no concurrent `<Dialog>` `inert` conflicts with `#root` overlays), with `min-h-0` scrollability and save-error recovery?
- [ ] **CLI Parity Check**: Does `apps/cli` expose equivalent subcommands/flags for the new capability, backed by `libs/core`?
- [ ] **Help & Documentation Check**: Are user guides in `apps/desktop/frontend/src/help/content/` updated for new/modified features, contextual `<HelpButton topicId="..." />` triggers added where appropriate, and `pnpm sync:help` re-run if CLI, Privacy, or Search definitions changed?
- [ ] **Test Coverage**: Are unit tests added/updated across Go (`libs/core/...`, `apps/desktop/...`, `apps/cli/...`), Frontend (`apps/desktop/frontend`), and Worker (`apps/mundus-worker`)?
- [ ] **Changeset & Release Notes Check**: Is a `.changeset/<name>.md` file included with user-facing, categorized descriptions (`### Features`, `### Improvements`, `### Fixes`) following Section 6?
- [ ] **Merge Request Description Check**: Does the MR include a clear, structured description following Section 7 (never an empty `--fill` description)?

---

## 6. Changeset & Release Notes Authoring Guidelines

Mundus uses Changesets (`.changeset/*.md`) to power automated version bumps, GitLab releases, and the in-app **What's New** dialog. Changelogs are read directly by Elder Scrolls Online players; they must be clear, engaging, and professional.

### 1. User-Centric Perspective

- Write notes from the perspective of what the **user or player** experiences, not how code was changed internally.
- Avoid internal commit prefixes in bullet points (e.g. do **not** write `feat(core): ...`, `refactor(desktop): ...`, or `bump dep xyz`).
- Never include raw git commit hashes or developer issue IDs in the bullet text.

### 2. Semantic Categories

Organize changeset content under standard markdown headings:

- `### Features`: New capabilities, new views, new CLI commands, or new privacy controls.
- `### Improvements`: Enhancements to existing workflows, performance optimizations, or UI polish.
- `### Fixes`: Bug resolutions, crash fixes, or correction of unexpected behavior.
- `### Documentation & Help`: Updates to Help Center guides or reference documentation.

### 3. Bullet Point Formatting

- Start each top-level bullet point with a bold feature or component title followed by a colon and a concise, player-friendly explanation (avoid internal file paths, symbol names, or infrastructure jargon):
  `- **<Feature or Topic>**: <Clear explanation of what changed and why it helps the player>.`
- Keep each bullet focused on one user-visible change so the **What's New** dialog renders scannable highlight cards instead of long run-on paragraphs; use separate bullets when multiple user-facing fixes or features ship together.
- To link directly to in-app documentation in the What's New dialog, append an optional `[Help: <topicId>]` tag:
  `- **Backup Automation**: Added scheduled snapshots before addon upgrades. [Help: backups#scheduled-snapshots]`

### 4. Target Packages

- Mundus is a multi-package monorepo (`mundus`, `desktop-frontend`, `desktop-backend`, `core`, `cli`).
- Always specify all affected packages in the changeset frontmatter so versioning bumps accurately reflect user-facing packages.
- Run `pnpm sync:changelog` whenever package changelogs need to be synchronized into `apps/desktop/CHANGELOG.md`.

---

## 7. Merge Request (MR) Authoring Guidelines

Every Merge Request must include a thorough, structured description so reviewers and future contributors understand the problem, design, and verification without having to reverse-engineer the diff.

- **Never rely on `glab mr create --fill` alone** when commits only have one-line titles; always pass an explicit `--description` (or update via `glab mr update`) with the following sections:
  - `## Summary`: Concise explanation of the user-facing problem or goal and the root cause(s).
  - `## Changes`: Key architectural, backend, frontend, CLI, and documentation changes (referencing affected packages/files).
  - `## Verification`: Exact test suites, linters, and manual/live checks run after the final edit, along with observed results.
  - `## Linked Issues` (when applicable): GitLab issue references (`Closes #<id>`, `Related to #<id>`).
