---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **AI Summary Addon Export**: Added an AI-friendly Markdown export option alongside JSON and CSV in **My Addons** (`Share Addon List -> Export`), allowing you to copy a compact summary directly to your clipboard or save it as a `.md` file without hitting AI context length limits while keeping full JSON exports intact. [Help: managing-addons#export-and-import]
- **CLI Addon Export Parity**: Added the `mundus-cli export` command supporting `--format json`, `--format csv`, and `--format markdown` (plus optional `--file` output or stdout piping).

### Documentation & Help

- **Managing Addons Guide & CLI Reference**: Documented the AI Summary (Markdown) export workflow and the new `mundus-cli export` command and flags in the in-app Help Center.
