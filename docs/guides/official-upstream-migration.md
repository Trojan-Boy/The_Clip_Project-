# Official Paperclip marketplace and MCP migration

The Kaleidoscope compatibility checkout retains its Windows-specific adapters and existing local instance. Do not merge the December release into a live database by replacing files or running an unreviewed migration.

## Current live compatibility layer

- A searchable **Plugins** marketplace at the company route `/plugins-marketplace` contains the actual bundled local package catalog and installed plugins. Builds and manifest/runtime compatibility must be checked before installation. Source-only examples are blocked from direct installation.
- **System plugins** remains available for instance-level lifecycle and SDK compatibility checks.
- **MCP connections** at `/instance/settings/mcp-connections` exposes redacted Antigravity native configuration inventory and the selected agent's existing exact per-tool policy. Cache entries do not prove a connection. An HTTPS setup wizard produces a copy-only native CLI registration command, which an operator may review and execute independently. The application does not silently install, authenticate, or invoke an external service.
- Global Antigravity configuration is not a company or agent security boundary. The installed native CLI rejects tested per-session MCP-server configuration fields. Managed Paperclip runtime connector grants, scoped gateway tokens, OAuth, health, audits and native provider catalog are separate from this compatibility layer.

## Upstream staging rehearsal

Source: [Paperclip v2026.1221.0](https://github.com/paperclipai/paperclip/releases/tag/v2026.1221.0), commit `f5ed6c430eaae358e0312eaaebfc5c9ea036c9d7`.

A separate checkout was used with a frozen-lockfile dependency install and lifecycle scripts disabled. The old and new migration directories contain 47 and 531 files, respectively; all 47 prior migration filenames and checked-out hashes match. The 484 pending official migrations were exercised with a disposable synthetic old-schema database, not with the existing demo company database.

Windows Git CRLF conversion caused the official guarded migration pair `0466_drop_project_environment.sql` / `0467_fair_human_torch.sql` to fail its published digest check. Restoring those two staging files to their original LF bytes matched the expected hard-coded SHA-256 values without modifying the guard or SQL. Retrying from a fresh disposable old-schema fixture completed all pending migrations and preserved a synthetic company, CEO/worker reporting hierarchy, assigned issue state, and stored MCP policy/work-directory configuration.

Database-record preservation does **not** prove adapter execution compatibility. The official release changes the runner and connector architecture; the legacy Windows Antigravity `coding_cli_local`, Ollama and OpenRouter paths must be independently checked or ported. Existing agent records must not be automatically changed to a different or paid provider. The full official gateway must not be advertised as active in the compatibility checkout until the staged runtime has passed end-to-end tests.

## Cutover acceptance gates

1. Keep the existing instance running while preparing a separate compatible upstream checkout; do not modify existing database files, authentication credentials or agent config during development.
2. Verify official provider catalog, generic MCP link/config setup, credential handling, grants, policy enforcement and audit events using mocked/local synthetic connections before enabling any live connector.
3. Verify the Windows adapter build, local Ollama inference, agent instructions and assigned task context delivery, folder guard and default-deny tool behavior without running existing customer/security tasks.
4. Confirm company, agent, issue, approval and run counts on a disposable database migration rehearsal with recoverable backup. Test clean rollback to the old release and isolate any copied credentials. Never start a migrated copy with background agents enabled.
5. Only when the user approves a verified cutover and all active runs are drained, back up and migrate the target instance. Keep the old instance and data recoverable. Do not automatically activate plugins, grant tools, authenticate external services or publish repository changes.

Upstream governance reference: [MCP Access Governance](https://github.com/paperclipai/paperclip/blob/v2026.1221.0/doc/MCP-ACCESS-GOVERNANCE.md); [Generic Remote MCP](https://github.com/paperclipai/paperclip/blob/v2026.1221.0/doc/connections/GENERIC-REMOTE-MCP.md).