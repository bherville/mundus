---
"mundus": minor
"core": minor
"desktop-backend": minor
"desktop-frontend": minor
"cli": minor
---

### Features

- **Runtime Performance & Stutter Monitoring**: Added the **Runtime Monitor** tab to **Performance & Diagnostics** so you can inspect captured frame spikes (such as loot, chest, or combat stutters), view attributed addon Lua time vs. ESO engine/GC pauses, see triggering ESO events, toggle or inspect culprit addons, and track average/worst frame times and Lua memory trends over time. [Help: troubleshooting-and-performance#runtime-performance-monitoring]
- **CLI & AI Diagnostics Parity**: Added `mundus-cli diagnostics runtime` (`--view summary|spikes|trends`, `--addon`, `--event`, `--min-ms`, `--sort`, `--limit`), added `mundus-cli diagnostics clear --type runtime` (preserving startup load times and profiler settings), and included runtime telemetry in Markdown and JSON exports via `mundus-cli diagnostics export` and Desktop **Export Diagnostics**. [Help: troubleshooting-and-performance#runtime-performance-monitoring]
