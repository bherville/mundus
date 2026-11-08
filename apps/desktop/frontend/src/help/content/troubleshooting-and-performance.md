---
id: troubleshooting-and-performance
title: "Troubleshooting & Performance"
category: troubleshooting
summary: "Load impact analysis, Lua error logs, hook collisions, and diagnostics."
tags: [performance, impact, profiler, errors, reporter, inspector, hooks, diagnostics, queue]
relatedViews: [performance, queue]
cliCommand: mundus-cli diagnostics export
order: 80
---

# Troubleshooting & Performance

Addons can significantly impact Elder Scrolls Online startup times, framerates, and UI responsiveness. Mundus includes a dedicated **Impact Analysis** view (`mundus://view/performance`) and diagnostic tools to help identify slow or buggy addons.

## AI Diagnostics Export {#export-diagnostics}

Mundus makes it easy to feed your system and telemetry diagnostics directly into AI reasoning models (such as Claude, Gemini, or ChatGPT) to quickly diagnose addon incompatibilities, slow loading screens, and Lua crashes:

- **Copy for AI (Markdown)**: Generates a complete, structured Markdown diagnostic report to your clipboard containing your system environment, load impact scores, full Lua error stack traces with line numbers, and hook collision audit tables.
- **Save Markdown / JSON**: Downloads the report as `.md` or `.json` to your local drive.
- **CLI Export**: Run `mundus-cli diagnostics export --format markdown` or `mundus-cli diagnostics export --format json -o diagnostics.json`.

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

## Inspecting Lua Error Logs {#error-logs}

In **Impact Analysis -> Error Logs**:

- **Full Dates & Times**: Every error displays both the exact date and time it occurred alongside its occurrence counter.
- **Sorting Options**: Sort errors by **Newest First**, **Oldest First**, **Most Frequent**, or **Least Frequent**.
- **Stack Trace Inspection**: View full call stack traces, line numbers, and search by keywords or suspected addons.
- **Clear Logs**: Click **Clear Logs** to truncate old error telemetry from `SavedVariables` and start a clean testing run. In the CLI, run `mundus-cli diagnostics clear --type errors`.

## Hook Collision Detection {#hook-conflicts}

In **Impact Analysis -> Hook Conflicts**:

- When two addons attempt to hook or overwrite the same core ESO UI function (such as `ZO_Compass_Update` or action bar handlers), UI bugs or frame drops can occur.
- `MundusInspector` flags conflicting callers so you can identify incompatible addons.
- Click **Clear Hooks** to reset recorded hook audit history, or run `mundus-cli diagnostics clear --type hooks`.

## Telemetry Refresh & Historical Data Lifecycle {#telemetry-lifecycle}

Understanding how ESO handles diagnostic data:

1. **In-Game to Disk**: In ESO, addon SavedVariables reside in the game's memory while playing. ESO flushes SavedVariables (`SavedVariables/!Mundus*.lua`) to disk **only** when you run `/reloadui` in chat, or when you log out / quit the game cleanly.
2. **Disk to Mundus**: Mundus reads the files whenever you switch to a diagnostics tab or click **Refresh Logs** / **Refresh Hook List**.
3. **Historical Persistence**: SavedVariables persist across game sessions by design. Old errors and hook audits are **never deleted automatically on game launch**. Use the **Clear Logs** / **Clear Hooks** buttons whenever you want a fresh slate.

## Background Task Queue {#task-queue}

The **Task Queue** view (`mundus://view/queue`):

- Displays all running, queued, completed, and failed operations (downloads, update checks, imports, backups).
- Click any task to inspect real-time console stdout/stderr logs.
- Click **Cancel Task** on any running or queued operation to safely abort it without leaving corrupted files.
