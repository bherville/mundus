---
"mundus": patch
"desktop-frontend": patch
---

Added an "Update Metadata" option to the My Addons page hamburger menu:
- Integrated a new backend `TypeUpdateMetadata` task into the task queue manager.
- Implemented `UpdateAllMetadata(ctx, progress)` in the manager to run via the background queue, enabling cancellation and logging of progress.
- Exposed `QueueUpdateMetadata` to trigger the background task from the Wails frontend.
- Added frontend store action `updateAllMetadata` to queue the task.
- Added an "Update Metadata" menu item in `InstalledView`'s action dropdown that queues the metadata task and displays success/error feedback.
