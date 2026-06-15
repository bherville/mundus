---
"desktop": minor
"cli": minor
"core": minor
---

feat: implement multi-context support (#26)

### Multi-Environment Support & UI Enhancements

- **Auto-Detect**: Scans available local drives and explicitly locates Windows User folders (even under Wine/Proton linux translations) to find "Live" and "PTS" ESO environments.
- **Context Management**: Added robust switching between Live and PTS environments, both in the UI Sidebar and via the CLI.
- **UI Consolidation**: Removed the redundant "Updates" screen, moving update indicators and checks directly into the "My Addons" view.
- **Persistent Defaults**: Context switching now permanently saves your preferred default context across application restarts.
- **CLI Parity**: Added `mundus-cli context auto-detect` command to mirror frontend capabilities.
