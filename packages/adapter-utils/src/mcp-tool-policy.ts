export type McpToolAccess = "allow" | "review" | "deny";
export type McpToolRule = { server: string; tool: string; access: McpToolAccess };
export type McpToolPolicy = { mode: "block_all" | "review_unlisted"; rules: McpToolRule[] };
export type McpToolIdentity = { server: string; tool: string };
const validIdentifier = /^[A-Za-z0-9_.:-]{1,128}$/;
export function validMcpIdentity(s: unknown): s is string { return typeof s === "string" && validIdentifier.test(s); }
export function parseMcpToolPolicy(value: unknown): McpToolPolicy {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid MCP tool policy");
  const candidate = value as Record<string, unknown>;
  if (candidate.mode !== "block_all" && candidate.mode !== "review_unlisted") throw new Error("Invalid MCP policy mode");
  if (!Array.isArray(candidate.rules) || candidate.rules.length > 200) throw new Error("MCP policy rules must be an array of at most 200 entries");
  const seen = new Set<string>();
  const rules = candidate.rules.map((entry): McpToolRule => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error("Invalid MCP rule");
    const { server, tool, access } = entry as Record<string, unknown>;
    if (!validMcpIdentity(server) || !validMcpIdentity(tool) || (access !== "allow" && access !== "review" && access !== "deny")) throw new Error("Use exact server and tool names; wildcards and command expressions are not allowed");
    const key = `${server}/${tool}`;
    if (seen.has(key)) throw new Error(`Duplicate MCP tool rule: ${key}`);
    seen.add(key);
    return { server, tool, access };
  });
  return { mode: candidate.mode, rules };
}
export function compileAntigravityMcpSettings(policy: McpToolPolicy, catalog: McpToolIdentity[] = []) {
  const checked = parseMcpToolPolicy(policy);
  const allow: string[] = [], ask: string[] = [], deny: string[] = ["unsandboxed(*)"];
  if (checked.mode === "block_all") deny.push("mcp(*)");
  else {
    const selected = new Set(checked.rules.map((r) => `${r.server}/${r.tool}`));
    for (const item of catalog) if (validMcpIdentity(item.server) && validMcpIdentity(item.tool) && !selected.has(`${item.server}/${item.tool}`)) deny.push(`mcp(${item.server}/${item.tool})`);
    for (const r of checked.rules) ({ allow, review: ask, deny }[r.access]).push(`mcp(${r.server}/${r.tool})`);
  }
  return { agentMode: "", toolPermission: "request-review", enableTerminalSandbox: true, allowNonWorkspaceAccess: false, permissions: { allow: [...new Set(allow)], ask: [...new Set(ask)], deny: [...new Set(deny)] } };
}
