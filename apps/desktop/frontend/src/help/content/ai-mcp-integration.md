---
id: ai-mcp-integration
title: "AI Agent Integration (MCP)"
category: settings-config
summary: "Connect Claude, Gemini, ChatGPT, and other Model Context Protocol (MCP) AI agents to inspect ESO addons, Lua errors, and diagnostics."
tags: [mcp, ai, claude, gemini, chatgpt, cursor, diagnostics, cli, http]
relatedViews: [settings, performance, installed]
cliCommand: mundus-cli mcp serve
order: 75
---

# AI Agent Integration (MCP)

Mundus includes a built-in **Model Context Protocol (MCP)** server so AI coding and gaming assistants—such as **Claude Desktop**, **Claude Code**, **Gemini CLI**, **ChatGPT**, **Cursor**, and **VS Code**—can inspect your Elder Scrolls Online (ESO) addon setup, analyze Lua error logs, audit hook collisions, and help troubleshoot performance issues.

> [!NOTE]
> Mundus MCP runs in **read-only mode by default** and operates strictly locally. No addon data or game logs are ever sent to external servers unless your chosen AI host queries the local server and you explicitly opt into write actions or online catalog tools.

## Security & Read-Only Model

- **Read-Only by Default**: Both `mundus-cli mcp serve` and the Desktop MCP HTTP server default to read-only access (`allow_writes = false`). Mutation tools are hidden from `tools/list` and blocked if invoked.
- **Opt-In Write Mode**: Enabling `--allow-writes` (CLI) or **Allow AI Write Actions** (Desktop **Settings -> Advanced**) unlocks `enable_addon`, `disable_addon`, `install_addon`, `update_addons`, `create_backup`, and `apply_profile`. Destructive file deletions (such as deleting SavedVariables or backups) are never exposed.
- **Privacy Framework Enforcement**: Online tools (`search_catalog`, `check_updates`, `install_addon`, `update_addons`) respect your **Settings -> Privacy & Network** preferences (`addon_updates`).
- **Secret Redaction**: MCP tools never expose raw configuration files, API keys, S3 credentials, Google Drive tokens, social auth tokens, or MCP Bearer tokens.

## Universal `stdio` Setup (Claude & Gemini CLI) {#stdio-setup}

For desktop and terminal AI hosts, `mundus-cli mcp serve` communicates over standard input/output (`stdio`) with zero open network ports.

1. Open **Settings -> Advanced -> AI / MCP Integration** in Mundus Desktop (or run `mundus-cli mcp config --client claude` / `mundus-cli mcp config --client gemini`).
2. Copy the generated JSON snippet under the **Claude Desktop / Code** or **Gemini CLI** tab:

```json
{
  "mcpServers": {
    "mundus": {
      "command": "mundus-cli",
      "args": ["mcp", "serve", "--transport", "stdio"]
    }
  }
}
```

3. Paste it into your AI host's MCP configuration file (for example, `~/.gemini/settings.json` for Gemini CLI or `claude_desktop_config.json` for Claude Desktop).
4. Pass `--context <name>` (e.g. `--context PTS`) to target a specific ESO installation context, or `--allow-writes` to permit management actions.

## Local Loopback HTTP Setup {#http-setup}

For MCP hosts that connect over Streamable HTTP:

1. Open **Settings -> Advanced -> AI / MCP Integration**.
2. Toggle **Enable Local MCP HTTP Server** on (default port: `48321`).
3. Mundus automatically generates a 32-byte `crypto/rand` Bearer token and binds strictly to `127.0.0.1` (non-loopback bindings are rejected).
4. Copy the configuration snippet from the **HTTP / ChatGPT** tab, or run:

```bash
mundus-cli mcp serve --transport http --listen 127.0.0.1:48321
```

> [!IMPORTANT]
> Every HTTP request to `/mcp` requires a valid `Authorization: Bearer <token>` header and rejects non-loopback `Origin` headers to prevent browser DNS rebinding attacks. Use **Regenerate** in Settings at any time to rotate the Bearer token.

## Available Tools, Resources & Prompts {#capabilities}

### Read-Only Tools
- `list_installed_addons`: List installed addons with optional `scope` and Mundus search `filter`.
- `get_addon_details`: Inspect manifest metadata, dependencies, and dependents by ID or folder.
- `search_catalog` & `check_updates`: Query online catalogs and check for available updates (governed by Privacy Settings).
- `get_error_logs`: Read `!MundusReporter` Lua runtime errors with filtering, sorting, and limits.
- `get_load_impact`: Inspect load impact scores, SavedVariables sizes, and `!MundusProfiler` load durations.
- `get_hook_collisions`: Audit `ZO_*` hook registrations and multi-addon conflicts from `!MundusInspector`.
- `get_dependency_graph`: Inspect addon dependency relationships and orphaned libraries.
- `get_diagnostics_report`: Generate the unified Markdown or JSON diagnostics report.
- `list_profiles`, `list_scopes`, `list_backups`, `list_contexts`: Inspect saved loadouts, accounts/characters, backup metadata, and ESO contexts.

### Opt-In Write Tools
- `enable_addon` / `disable_addon`: Toggle addons globally or for a specific account/character scope.
- `install_addon` / `update_addons`: Install or update managed addons (governed by Privacy Settings).
- `create_backup`: Capture a SavedVariables backup snapshot before making changes.
- `apply_profile`: Apply a saved addon profile.

### Resources & Guided Prompts
- **Resources**: `mundus://diagnostics/report`, `mundus://diagnostics/errors`, `mundus://diagnostics/hooks`, `mundus://diagnostics/load`, `mundus://addons/installed`, and `mundus://profiles`.
- **Prompts**: `diagnose_lua_errors`, `optimize_performance`, and `audit_dependencies`.

## Troubleshooting {#troubleshooting}

- **Port Conflict Error in Settings**: If port `48321` is already in use, change **Local HTTP Port** to another port (e.g. `48322`) and blur the input to restart the listener.
- **No Lua Errors or Hook Collisions Found**: Ensure the optional companion addons (`mundus-reporter`, `mundus-inspector`, `mundus-profiler`) are installed and you have logged into ESO at least once so SavedVariables are written to disk.
- **Write Tool Rejected**: Restart your `stdio` session with `--allow-writes` or enable **Allow AI Write Actions** in **Settings -> Advanced**.
