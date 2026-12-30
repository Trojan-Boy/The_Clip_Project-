export const CONNECTOR_CATEGORIES = {
  dev: "Developer tools",
  chat: "Communication",
  pm: "Project management",
  design: "Design",
  cloud: "Cloud services",
  custom: "PC & webhooks",
} as const;

export type ConnectorCategory = keyof typeof CONNECTOR_CATEGORIES;
export type ConnectorSetup = "reference_only" | "remote_mcp" | "local_operator" | "plugin_webhook";
export interface ConnectorCatalogEntry {
  id: string;
  name: string;
  category: ConnectorCategory;
  description: string;
  setup: ConnectorSetup;
}

/** Visual catalog adapted from The Clip Project's connector room.
 * Entries describe platforms, NOT live connections, credentials or availability.
 * Native MCP inventory and grants come only from the existing agent MCP controls.
 */
export const CONNECTOR_CATALOG: readonly ConnectorCatalogEntry[] = [
  { id: "github", name: "GitHub", category: "dev", description: "Code repositories, issues and pull requests.", setup: "reference_only" },
  { id: "gitlab", name: "GitLab", category: "dev", description: "Repositories, merge requests and continuous integration.", setup: "reference_only" },
  { id: "slack", name: "Slack", category: "chat", description: "Workspace messaging and notification channels.", setup: "reference_only" },
  { id: "discord", name: "Discord", category: "chat", description: "Server conversations and bot channels.", setup: "reference_only" },
  { id: "linear", name: "Linear", category: "pm", description: "Issue tracking, planning and project coordination.", setup: "reference_only" },
  { id: "jira", name: "Jira", category: "pm", description: "Boards, sprints, tickets and project tracking.", setup: "reference_only" },
  { id: "notion", name: "Notion", category: "pm", description: "Knowledge bases, documents and workspace databases.", setup: "reference_only" },
  { id: "google_workspace", name: "Google Workspace", category: "chat", description: "Email, calendars, documents and collaboration.", setup: "reference_only" },
  { id: "figma", name: "Figma", category: "design", description: "Design files, prototypes and team design specifications.", setup: "reference_only" },
  { id: "vercel", name: "Vercel", category: "cloud", description: "Application deployments and hosted project builds.", setup: "reference_only" },
  { id: "remote_mcp", name: "Custom remote MCP", category: "custom", description: "Inspect real Antigravity provider inventory and prepare a reviewed setup command for a trusted HTTP MCP server.", setup: "remote_mcp" },
  { id: "local_agent", name: "Local PC Access", category: "custom", description: "Review local desktop/operator configuration in Personal AI. Device availability is not established here.", setup: "local_operator" },
  { id: "webhook", name: "Webhooks", category: "custom", description: "Inspect existing plugin-declared webhook capabilities in System Plugins, if an appropriate plugin is installed.", setup: "plugin_webhook" },
];

export const CONNECTOR_SETUP_LABELS: Record<ConnectorSetup, string> = {
  reference_only: "Native connector unavailable",
  remote_mcp: "Setup supported",
  local_operator: "Local setup",
  plugin_webhook: "Plugin-dependent",
};

export function filterConnectorCatalog(search: string, category: ConnectorCategory | "all", supportedOnly: boolean) {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return CONNECTOR_CATALOG.filter((entry) => {
    if (category !== "all" && entry.category !== category) return false;
    if (supportedOnly && entry.setup === "reference_only") return false;
    const haystack = [entry.name, entry.description, CONNECTOR_CATEGORIES[entry.category]].join(" ").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
