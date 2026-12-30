# Kaleidoscope plugin and connector room

Kaleidoscope retains the existing Paperclip API-v1 plugin runtime and adds a
company-level visual navigator adapted from The Clip Project's original
Connector Room. It does **not** import the old connector database, credentials,
or simulated connection-check service.

## Where to go

| Page | Purpose |
| --- | --- |
| Company sidebar → **Connectors** (`/<company-prefix>/connectors`) | Browse categorized integration references and actual setup paths; select an agent in the embedded MCP section. |
| Company sidebar → **Plugins** (`/<company-prefix>/plugins-marketplace`) | Search and filter the local bundled and installed plugin catalog; inspect per-plugin details, build state, and installation review. |
| Instance Settings → **System plugins** (`/instance/settings/plugins`) | Install reviewed packages, view status, settings, health, declared tools and capabilities, and enable/disable or remove plugins. |
| Instance Settings → **MCP connections** (`/instance/settings/mcp-connections`) | Inspect native Antigravity provider inventory and exact agent-specific tool permissions. |

The platform catalog includes GitHub, GitLab, Slack, Discord, Linear, Jira,
Notion, Google Workspace, Figma, Vercel, custom remote MCP, Local PC Access,
and Webhooks. External-platform cards are **references, not connected accounts**.
This fork has not imported the latest upstream native cloud REST/OAuth connector
runtime or its provider-specific sign-in and sync handlers. Those cards identify
the limitation explicitly. A compatible trusted remote MCP provider, if one
exists, can be set up through the existing MCP workflow; no provider endpoint
or credentials are inferred from a card. Local PC Access points to Personal AI
(operator configuration is not proof of device availability), and Webhooks
points to installed plugin management (actual webhook behavior depends on the
installed plugin and its declared capabilities).

## Build and review a plugin

1. Open Plugins and select a bundled package. The marketplace reports
   `compiled` only when the declared package identity and contained manifest,
   worker and required UI artifact paths are present; `source_only` requires
   building and reviewing first; `invalid` indicates invalid metadata.
   No manifest JavaScript is imported by discovery.
2. To build a trusted bundled example from your own reviewed source checkout,
   run the corresponding workspace build from the repository root. For the
   Hello World example:

   ```powershell
   pnpm --filter @paperclipai/plugin-hello-world-example build
   ```

3. Refresh the marketplace. Review the plugin's source and requested
   capabilities. In System Plugins, the SDK compatibility panel checks pasted
   manifest **JSON**, without downloading or running code, against this host's
   real version, supported API family, and capability list. Do not paste secrets.
4. In the plugin detail page, **Review installation** requires an explicit
   confirmation. Source-only/invalid bundled entries are blocked by the API
   before the installer. Installation can execute instance-wide plugin code and
   activate its declared capabilities; the preflight and presence of generated
   artifacts do not establish trust, signature, dependency, or runtime health.
   Only install code you reviewed and trust.
5. Review registered status and health/settings in System Plugins after
   installation. A registered, disabled, or error-state plugin is not necessarily
   ready. An installed plugin's capability declarations are visible on its
   marketplace detail page.

For the seven bundled reference packages in this checkout, catalog availability
is calculated from local artifacts. A fresh clone may need builds. The earlier
local verification found three compiled examples and four source-only examples;
no third-party plugin was installed during development or verification.

## Configure an authorized MCP server and grant tools

The connector room does not directly authenticate or connect cloud services.
Use its embedded **MCP connections** section with an Antigravity CLI agent:

1. Select your current company and the exact agent. Refresh the native provider
   inventory. It reports names/configuration state only; cached tool schemas
   may be stale and do not prove network health.
2. If you already have a trusted, authorized remote **HTTP MCP** endpoint, use
   "Connect your own remote MCP server". The form locally prepares a native
   `agy mcp add --type http ...` command; it never executes the command, contacts
   the endpoint, stores credentials, or forwards your URL to the backend.
   Review it and run it yourself in PowerShell only if appropriate. Native
   registration is provider-wide, not company- or agent-specific, so restrict
   other agents before registering. If the provider needs authentication,
   follow its official native authentication process. No raw tokens in GitHub
   issues, plugin manifests, or the command-preparation form.
3. Refresh connections and cached tools. Give the chosen agent an exact
   `server/tool` rule: **Review** is the normal choice, **Allow** auto-approves
   that specific operation, **Deny** blocks it. Block all disables MCP for an
   applicable session; unmanaged inherits the provider's behavior. Save the
   policy for new runs. Instructions are guidance, not access controls.
4. Per-session rules are implemented for Antigravity CLI only. Other adapters
   display an explicit unsupported state. Known unassigned tools are denied
   under the specific-tool policy, unknown ones fall back to provider review;
   this is not a complete sandbox or an adversarial access boundary.
5. Verify the result using trusted, non-destructive fixtures. Do not equate
   inventory, a successful process exit, an installed plugin, or a catalog card
   with an authenticated service connection or completed agent task.

See [Agent Tools & MCP](agent-mcp-tools.md) and the
[SDK README](../../packages/plugins/sdk/README.md) for exact implementation and
verification notes.

## API and compatibility

The board-authorized `GET /api/plugins/marketplace` returns real bundled plugin
metadata without installing packages; `GET /api/plugins/compatibility` and
`POST /api/plugins/compatibility/check` perform capability and manifest preflight.
The existing plugin lifecycle routes manage deliberate installation and health.
Agent-specific `GET/PATCH /api/agents/:id/mcp-tools` reads provider inventory and
updates that agent's policy under company/board checks.

The legacy connector room's simulated `testConnector` route is intentionally
not imported; no fake "Connected" status is persisted or displayed. The new
connector room reuses existing guarded APIs without adding a connector table,
credential store, OAuth gateway, external account grant, or service health
claim. The newer upstream
[Plugins marketplace release](https://github.com/paperclipai/paperclip/blob/master/releases/v2026.1207.0.md)
and [MCP access governance](https://github.com/paperclipai/paperclip/blob/master/doc/MCP-ACCESS-GOVERNANCE.md)
describe a broader migration, which requires separate isolated runtime and data
migration review.
