---
"mundus": minor
"core": minor
"cli": minor
"desktop-frontend": minor
"desktop-backend": minor
---

### Features

- **AI Diagnostics Export**: Added the ability to export full diagnostic telemetry across all tabs (Load Impact, Error Logs, Hook Conflicts, and Environment Context) formatted as structured Markdown (ideal for pasting into AI reasoning agents like Claude, Gemini, or ChatGPT) or JSON.
- **Error Log Date Formatting & Sorting**: Error Logs now display complete localized dates and times (not just times) with relative time badges, and include sorting controls (**Newest First**, **Oldest First**, **Most Frequent**, **Least Frequent**).
- **Diagnostic History Management**: Added one-click **Clear Logs** and **Clear Hooks** buttons to reset historical telemetry from `SavedVariables` for clean testing runs.
- **CLI Diagnostics Parity**: Introduced `mundus-cli diagnostics` with subcommands `load`, `errors`, `hooks`, `export`, and `clear`.
