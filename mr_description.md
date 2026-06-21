This Merge Request implements the Addon Change Log feature, satisfying the requirements for [Work Item #17](https://gitlab.com/bherville/mundus/-/work_items/17). It allows users to view the release history and changelogs for ESO addons directly from the application's side details panel, complete with version selection, automatic BBCode-to-Markdown conversion, and direct links to ESOUI.

Closes #17

## Comprehensive Overview of Changes

### Frontend Changes

- **Changelog Parsing Utility**:
  - `apps/desktop/frontend/src/utils/changelogParser.ts` (NEW): Implements `parseChangelogVersions` to split raw BBCode changelogs from ESOUI into discrete version entries using regex heuristics (targeting bold headers like `[B]v1.0.0[/B]` or date patterns). Renames single-entry results to "Full Changelog" for optimal UX.
  - `apps/desktop/frontend/src/utils/changelogParser.test.ts` (NEW): Adds comprehensive unit tests validating parsing robustness across multiple format types (various tags, prefixes, dates, and fallback behaviors).
- **Details Panel Integration (`apps/desktop/frontend/src/components/AddonDetailsModal.tsx`)**:
  - Fetches the changelog asynchronously when an addon is selected using the new Wails-bound `GetChangeLog` method.
  - Renders a collapsable Change Log section at the top of the details panel, above the Description section.
  - Provides a `<select>` dropdown next to the Change Log header allowing users to toggle between different parsed version entries.
  - Displays localized status badges next to the selector indicating if the chosen version is the currently installed version or the next available update.
  - Renders parsed changelogs safely using `ReactMarkdown`.
  - Integrates an `<ExternalLink>` to the addon's changelog anchor on ESOUI.
  - Implements collapsable headers with smooth chevron icons for the Description and Local Details sections.
  - Fixes UI shifting issues by maintaining layout structural constraints when collapsing sections.
- **Card Shortcut (`apps/desktop/frontend/src/components/AddonCard.tsx`)**:
  - Appends a "View Changes" shortcut link in the addon card when an update is available. Clicking this link opens the details panel with the Change Log pre-expanded.

### Backend Changes

- **Domain Model updates (`libs/core/domain/types.go`)**:
  - Added `ChangeLog` to `AddonMetadata` (using `omitempty` to prevent serializing raw changelogs to the local `mundus.json` database).
- **ESOUI API Mapping (`libs/core/provider/esoui/models.go`)**:
  - Mapped the ESOUI `UIChangeLog` string field in `APIAddon` and converted it to the domain `ChangeLog` in `ToAddonMetadata()`, treating `"None"` as empty.
- **Provider Interface (`libs/core/provider/provider.go`, `esoui.go`)**:
  - Extended the `AddonProvider` interface with `GetChangeLog(id string) (string, error)`.
  - Implemented `GetChangeLog` in `ESOUIProvider` to fetch extended details (including changelogs) from the ESOUI filedetails endpoint on-demand.
- **Manager Delegation (`libs/core/manager/manager.go`, `manager_test.go`)**:
  - Exposed `GetChangeLog` via `AddonManager`, updating mock structures in tests to maintain compilation sanity.
- **Wails Binding (`apps/desktop/app.go`)**:
  - Bound the `GetChangeLog` method to the desktop Wails application so it is callable from React.

## Context and Rationale

- **BBCode parsing**: ESOUI changelogs are written in BBCode. Since React renders markdown natively, we parse the raw BBCode and translate standard formatting tags (like `[B]`, `[I]`, `[U]`, `[COLOR]`, `[URL]`, `[LIST]`) into standard markdown syntax to ensure readability.
- **Visual Stability**: Transitioning state updates and collapse toggles could shift surrounding text. The dropdown list and collapsable header designs ensure that elements remain stable without shifting headers or causing jumping layouts.
- **Cross-Platform/Performance**: Changelogs are fetched lazily/on-demand to prevent polluting network payloads during startup and to optimize memory usage on lower-end devices.

## Impact on System

- Enhures high transparency during updates, letting users review exact release notes before choosing to download.
- Lays down a reusable pattern for lazy-loading extra details from providers.
