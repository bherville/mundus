---
"mundus": patch
---

Refactored React components to enforce reuse, implemented background task cancellation in backend and frontend, and excluded unmanaged addons from update checks.

### Features & Refactoring
- **Background Task Cancellation**: Upgraded the queue manager (`internal/queue/queue.go`) to use Go's standard `context.Context` to cleanly abort running operations. Refactored backend task handlers in `app.go` (`autoLinkUnmanaged`, `QueueUpdateCheck`, `QueueDownload`) to check `ctx.Done()` and exit gracefully. Added a "Cancel Task" button to the task UI and updated statuses.
- **Unmanaged Addon Update Exclusions**: Excluded unmanaged addons from update checks in `QueueUpdateCheck` to prevent redundant ESOUI API calls. Added a dedicated "Unmanaged Addons" section in the Updates view to display these addons.
- **Component Standardization**: Created `UIComponents.tsx` (reusable components for Loading, Error, Empty State, and Page Headers) and `TaskComponents.tsx` (reusable components for Task Status Badges, Logs, and Queue Cancel button) to eliminate UI duplication. Refactored `InstalledView`, `UpdatesView`, `DownloadsView`, `QueueView`, `QueueModal`, and `Sidebar` to consume these shared components.
