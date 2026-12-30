# Agent Tools & MCP

This first version adds an Agent Details Tools & MCP tab and board-only policy API for Antigravity CLI agents. It does **not** install or authenticate MCP servers or claim to sandbox all built-in tools. Configure a trusted server through the Antigravity MCP manager or workspace configuration, then refresh cached schema names and assign exact `server/tool` rules. Cached tools can be stale. Avoid wildcard grants.

- Unmanaged: legacy provider behavior, no per-agent override.
- Block all: passes `mcp(*)` as a deny rule for the session.
- Assign specific tools: selected tools may be Allow (automatic permission for that exact call), Review (approval required), or Deny. All other discovered tools are denied, and unrecognized/undiscovered tools fall back to provider review; this is not a complete hard allowlist of future unknown tools.

The adapter generates an ephemeral settings file, forces request-review mode with sandbox enabled, disallows unsandboxed commands, and removes the file after the run. No global settings are changed. Board-only API checks and config revisions record edits; the local-trusted mode is not an adversarial access-control boundary. For production, use authenticated mode, true per-agent process/workspace isolation, and managed tool gateways. Other providers are explicitly unsupported by this first panel.

Verified 2026-12-30: exact synthetic Antigravity local MCP `allowed_echo` returned ALLOWED_OK; `denied_echo` was blocked by native permission engine. Fixture marker log contained only allowed_echo. Unit tests reject wildcards, duplicate names, malformed rules and verify known unassigned deny. No real security scanning or external sites were used.

Agent Instructions: coding_cli_local and Ollama now read bounded managed instruction entry files and include them in runtime prompts; missing/unreadable configured entries stop the run. See regression tests.

## Native MCP connection management (compatibility layer)

Tools & MCP now lists the configuration reported by the installed Antigravity CLI (`agy mcp list` via its fixed native Windows executable). The board/company-protected endpoint never returns raw provider output, command arguments, URL values, tokens or credentials; it only returns recognized server names and status. An unrecognized list format or unavailable executable reports unavailable; an empty native list does not imply cached schemas are current. No connection health is checked and no server is queried automatically. Cached schemas are shown separately.

The **Connect your own remote MCP server** form prepares an official `agy mcp add --type http ...` command for the board owner to review and execute explicitly in PowerShell. It does not send the entered address to the application backend, add a global configuration, contact any server, or accept API keys, credentials, commands or query strings. After native provider setup, refresh the inventory and add exact tool permissions to individual agents; select the server in the connection list or use its discovered tool schemas. Provider-wide registration makes a server potentially visible to unmanaged agents; restrict other agents first.

The installed `agy mcp add` flags have no agent/workspace scope, and native `--settings` rejected `mcpServers`, `mcp.servers`, and `mcpServerConfig` as unknown keys during a read-only probe. This compatibility layer is not the newer official Paperclip gateway's `Apps / Connect an app / Connect your own MCP server` OAuth, secret vault, per-connection profiles and audit lifecycle. Upstream's `doc/connections/GENERIC-REMOTE-MCP.md` and `doc/MCP-ACCESS-GOVERNANCE.md` describe that separate migration target. Until a supported isolated registration interface exists, do not attempt to pass arbitrary stdio commands or remote connection registration through the agent API.

Synthetic tests verify parser redaction, fail-closed unknown output, safe copy-only registration generation, and rejection of credential-bearing/nonpublic addresses and shell syntax. The installed CLI's actual empty-list output was verified; populated list-format compatibility is conservatively parsed and may need refinement with a trusted real configured server.

## Connector room navigation

The company Sidebar → **Connectors** now exposes the original Clip-style
visual platform catalog and directly embeds the same native MCP inventory and
agent-specific policy management described above, scoped to the current company.
No extra connector database or simulated health-check API is used. External
platform cards are reference only, and selecting one never registers or
authenticates a provider. See [Plugin and connector room](plugin-and-connector-room.md)
for the complete setup walkthrough and plugin marketplace distinction.