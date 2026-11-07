---
id: troubleshooting-and-performance
title: "Troubleshooting & Performance"
category: troubleshooting
summary: "Load impact analysis, Lua error logs, hook collisions, and diagnostics."
tags: [performance, impact, profiler, errors, reporter, inspector, hooks, queue]
relatedViews: [performance, queue]
cliCommand: mundus-cli context list
order: 80
---

# Troubleshooting & Performance

Addons can significantly impact Elder Scrolls Online startup times, framerates, and UI responsiveness. Mundus includes a dedicated **Impact Analysis** view (`mundus://view/performance`) and diagnostic tools to help identify slow or buggy addons.

## Load Impact Analysis {#load-impact}

In **Impact Analysis -> Load Impact**:

- **Static Footprint**: Analyzes folder size on disk, number of `.lua` source files, and the size of `SavedVariables` data tables.
- **Impact Level**: Calculates an overall impact score (`Minimal`, `Moderate`, `Heavy`) to highlight resource-intensive addons.
- **Measured In-Game Startup**: When paired with the companion `MundusProfiler` addon, displays exact milliseconds taken to load each addon during the game's splash screen.

## Companion Diagnostic Addons

Mundus includes three optional companion addons that integrate directly into the ESO client:

1. **MundusProfiler (`mundus:mundus-profiler`)**: Measures exact addon loading times and memory allocations during startup.
2. **MundusReporter (`mundus:mundus-reporter`)**: Captures in-game Lua error stack traces, execution counts, and suspected culprit addons.
3. **MundusInspector (`mundus:mundus-inspector`)**: Audits UI function hooks (`ZO_PreHook` and `ZO_PostHook`) to catch collisions between conflicting addons.

You can install or update these companion addons directly from the Impact Analysis view headers.

## Inspecting Lua Error Logs

In **Impact Analysis -> Error Logs**:

- View all runtime Lua errors recorded by `MundusReporter`.
- See the full call stack trace, line numbers, and frequency count.
- Filter errors by suspected addon name to quickly report bugs to authors.

## Hook Collision Detection

In **Impact Analysis -> Hook Conflicts**:

- When two addons attempt to hook or overwrite the same core ESO UI function (such as `ZO_Compass_Update` or action bar handlers), UI bugs or frame drops can occur.
- `MundusInspector` flags conflicting callers so you can identify incompatible addons.

## Background Task Queue {#task-queue}

The **Task Queue** view (`mundus://view/queue`):

- Displays all running, queued, completed, and failed operations (downloads, update checks, imports, backups).
- Click any task to inspect real-time console stdout/stderr logs.
- Click **Cancel Task** on any running or queued operation to safely abort it without leaving corrupted files.
