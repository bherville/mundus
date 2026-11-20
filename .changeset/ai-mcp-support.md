---
"mundus": minor
"desktop-frontend": minor
"desktop-backend": minor
"core": minor
"cli": minor
---

### Features

- **AI Agent Integration (MCP)**: Added Model Context Protocol (MCP) support so AI assistants like Claude Desktop, Claude Code, Gemini CLI, ChatGPT, Cursor, and VS Code can inspect your installed ESO addons, Lua runtime error logs, load impact metrics, hook collisions, dependency graph, profiles, and backups. [Help: ai-mcp-integration]
- **CLI MCP Server & Client Setup (`mundus-cli mcp`)**: Added `mundus-cli mcp serve`, `mundus-cli mcp config`, and `mundus-cli mcp tools` supporting zero-port `stdio` JSON-RPC 2.0 by default as well as opt-in localhost-only Streamable HTTP. [Help: cli-reference#mundus-cli-mcp]
- **Desktop AI / MCP Settings & Security Controls**: Added an **AI / MCP Integration** panel in **Settings -> Advanced** with read-only-by-default enforcement, an opt-in local loopback HTTP server toggle, port configuration, Bearer token copy/regeneration, an explicit **Allow AI Write Actions** safety toggle, and one-click configuration snippets for Claude, Gemini CLI, and HTTP clients. [Help: ai-mcp-integration]
