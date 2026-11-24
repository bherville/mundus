---
id: troubleshooting-and-performance
title: "Troubleshooting & Performance"
category: troubleshooting
summary: "Load impact analysis, Lua error logs, hook collisions, diagnostics, and feedback tickets."
tags: [performance, impact, profiler, errors, reporter, inspector, hooks, diagnostics, queue, feedback, bugs, tickets, suggestions, privacy]
relatedViews: [performance, queue, feedback]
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

## Runtime Performance Monitoring {#runtime-performance-monitoring}

In **Impact Analysis -> Runtime Monitor** (powered by `!MundusProfiler`), you can diagnose intermittent gameplay stutters—such as half-second freezes when killing enemies, opening chests, or picking up loot—and track ongoing addon performance trends over time.

### Recording Workflows in ESO

1. **Manual Start / Stop**: Run `/mp start` in chat before testing (for example, before opening a chest or looting), then `/mp stop` when finished.
2. **Continuous Background Monitoring**: Enable **Continuous Background Monitoring** in `Settings -> AddOns -> Mundus Profiler` (or run `/mp continuous on`) to record frame spikes automatically whenever you play.
3. **Slash Commands**:
   - `/mp` or `/mp ui`: Toggle the in-game Mundus Profiler window (with **Load Times**, **Runtime Summary**, and **Recent Spikes** tabs).
   - `/mp start` / `/mp stop`: Start or stop a manual runtime monitoring session.
   - `/mp status`: Print current recording mode, threshold, captured spikes, and top suspected addon to chat.
   - `/mp continuous on|off`: Toggle automatic background monitoring on login/reload.
   - `/mp threshold <ms>`: Set the minimum frame duration in milliseconds to log as a spike (16–500 ms, default `50`).
   - `/mp clear`: Clear recorded runtime spikes, addon stats, and trends while keeping startup load times and settings.

### Diagnosing Loot, Chest & Combat Stutters

1. Trigger the stutter in-game with monitoring active, then run **`/reloadui`** (or log out cleanly) so ESO flushes `!MundusProfiler.lua` to disk.
2. Open **Performance & Diagnostics -> Runtime Monitor** in Mundus Desktop (or run `mundus-cli diagnostics runtime --view spikes --event LOOT`).
3. Use the **Event filter** (e.g., `LOOT`, `OPEN_LOOT`, `COMBAT`) or **Combat Only** toggle in the **Frame Spike Inspector** to isolate matching freezes.
4. Inspect the **Frame Time Attribution** bar to see how much of the stutter came from tracked callbacks versus unattributed ESO engine work or Lua garbage collection sweeps (`GC Delta`), and check **Suspected Enabled Addons Listening to Trigger Events**—Mundus scans your currently enabled addons' `.lua` files for listeners of the spike's triggering ESO event so you can spot and toggle suspect addons without risky in-game metatable hooks.
5. View **Performance Trends Over Time** to monitor average/worst frame times, spike frequency, and Lua memory usage across play sessions.

## Companion Diagnostic Addons

Mundus includes three optional companion addons that integrate directly into the ESO client:

1. **MundusProfiler (`mundus:mundus-profiler`)**: Measures exact addon loading times and memory allocations during startup.
2. **MundusReporter (`mundus:mundus-reporter`)**: Captures in-game Lua error stack traces, execution counts, and suspected culprit addons (automatically filtering known benign startup probes such as `LibDebugLogger`'s `TimeSync.lua` `Time Sync` calibration error).
3. **MundusInspector (`mundus:mundus-inspector`)**: Audits UI function hooks (`ZO_PreHook` and `ZO_PostHook`) to catch collisions between conflicting addons.

You can install or update these companion addons directly from the Impact Analysis view headers.

## Inspecting Lua Error Logs {#error-logs}

In **Impact Analysis -> Error Logs**:

- **Full Dates & Times**: Every error displays both the exact date and time it occurred alongside its occurrence counter.
- **Sorting Options**: Sort errors by **Newest First**, **Oldest First**, **Most Frequent**, or **Least Frequent**.
- **Stack Trace Inspection**: View full call stack traces, line numbers, and search by keywords or suspected addons. When a suspected addon matches an installed addon, click its chip in **Error Details** to open the slide-out **Addon Details** panel directly.
- **Automatic Noise Filtering**: Known intentional startup calibration probes (such as `LibDebugLogger`'s `TimeSync.lua` `Time Sync` message) are automatically filtered out so only genuine addon errors are shown.
- **Clear Logs**: Click **Clear Logs** to truncate old error telemetry from `SavedVariables` and start a clean testing run. In the CLI, run `mundus-cli diagnostics clear --type errors`.

## Hook Collision Detection {#hook-conflicts}

In **Impact Analysis -> Hook Conflicts**:

- When two addons attempt to hook or overwrite the same core ESO UI function (such as `ZO_Compass_Update` or action bar handlers), UI bugs or frame drops can occur.
- `MundusInspector` flags conflicting callers so you can identify incompatible addons.
- **Interactive Addons Involved**: Each entry under **Callers / Addons involved** automatically resolves against your installed addons to display its display name, folder name (when different), enabled/disabled status indicator, installed version, and any pending update cue. Click any installed addon chip to slide out its **Addon Details** panel where you can inspect metadata, toggle it on or off, update it, or open its local folder. Uninstalled or core ESO callers (such as `Unknown`) appear as muted non-interactive badges with explanatory tooltips showing the recorded source line.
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

## Submitting Feedback & Bug Tickets {#submitting-feedback}

Mundus includes a built-in **Feedback & Bug Reports** screen (`mundus://view/feedback`), accessible from the left sidebar (**Feedback**), **About -> Submit Feedback**, or the **Help** header bar.

### How It Works

1. **Open the Feedback Screen**: Click **Feedback** in the left sidebar footer.
2. **Review Captured Metadata & Privacy Controls**: Before you type anything, the **What Information Is Captured & Submitted** panel displays the exact local details prepared for your ticket and lets you toggle each group on or off.
3. **Choose a Feedback Category**: Pick the category that best describes your ticket from the **Feedback Category** dropdown:

| Category | When to Choose It | Applied Label |
| :--- | :--- | :--- |
| **Bug Report** | Something in Mundus is broken, crashing, or behaving unexpectedly | `bug` |
| **Issue / Troubleshooting** | You need help with addon setup, scopes, backups, or configuration | `support` |
| **Feature Suggestion** | You want to propose a new feature, integration, or workflow improvement | `feature` |
| **UI / UX Improvement** | You have feedback on layout, readability, accessibility, or polish | `enhancement` |
| **Other Feedback** | General comments, documentation feedback, or questions | `user-feedback` |

4. **Write Your Summary & Details**: Fill in a brief **Summary / Title** and **Details** (plus optional **Steps to Reproduce** and **Expected Behavior** when reporting a bug or issue).
5. **Preview & Submit**: Click **Preview Exact Submitted Ticket Payload** if you want to inspect the exact Markdown before sending, then choose how to submit:
   - **Submit Feedback Ticket**: Sends your ticket directly from Mundus to the GitLab issue tracker and returns the new ticket number (`#IID`) and link. If you are signed in to a Mundus Account (especially with **GitLab Linked** in **Settings -> Account & Sync**), your verified `@handle` and GitLab profile are attached to the ticket automatically.
   - **Open Pre-Filled Ticket in GitLab**: Opens GitLab's New Issue page in your web browser with your title, category, version, timestamp, and description pre-filled so you can submit under your own GitLab account.
   - **Copy Ticket Markdown**: Copies the formatted Markdown ticket to your clipboard.

### Automatic Version, Date & Time Inclusion

When enabled, Mundus automatically inserts:

- **Current Mundus Version** (for example, `v0.65.3`)
- **Submission Date & Time** (captured automatically at the exact moment you submit, in both your local timezone and UTC ISO-8601)
- **Platform & Hardware Specs** (when permitted: OS/architecture, OS version/distro, CPU model and core count, total RAM, and display resolution/scaling—never machine names, serials, or personal identifiers)

This ensures maintainers and automated issue triage already have your Mundus version and submission timestamp upfront—so you don't get asked which version of Mundus you are using after submitting a ticket.

### Controlling What Local Information Is Captured

Every piece of captured local information is transparent and optional:

- **Per-Ticket Checkboxes**: On the Feedback screen, you can independently uncheck **Include Mundus Version & Submission Date/Time**, **Include Local Platform & Hardware Info**, or **Attach Redacted Addon & Diagnostic Summary**. Unchecked items show a **Not Captured** badge and are omitted from both the preview and the submitted ticket—you can still submit your feedback without sharing local system details.
- **Default Privacy Preferences (`Settings -> Privacy`)**: Under **In-App Feedback & Bug Ticket Submission**, you can disable direct network submission entirely (`feedback_enabled`) or set **Default Local Metadata Included in Feedback** to:
  - **Version, Date/Time & OS/Arch (Recommended)**
  - **Mundus Version & Date/Time Only (No OS/Hardware Info)**
  - **None (Do Not Capture Local Info by Default)**
- **Redacted Diagnostics**: When you opt in to attaching the diagnostic summary, Mundus sends only aggregate counts (installed/enabled addons, impact score, companion addon status, and up to 3 recent Lua error previews) with local usernames and home paths automatically redacted.

### Submitting Feedback from the CLI

You can also preview or submit feedback from a terminal with `mundus-cli`:

- Preview with full disclosure: `mundus-cli feedback preview --category bug --title "Summary" --description "Details..."`
- Submit without local OS or version info: `mundus-cli feedback submit --category suggestion --title "Idea" --description "Details..." --no-system-info --no-version-info`
- List available categories: `mundus-cli feedback categories`
