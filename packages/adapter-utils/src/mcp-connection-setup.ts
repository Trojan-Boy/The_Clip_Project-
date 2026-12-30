import { validMcpIdentity } from "./mcp-tool-policy.js";

// Produces a COPY-ONLY PowerShell command for manual native provider registration.
// No credentials, URI queries/fragments, private hosts, shell syntax or execution here.
export function generateAntigravityMcpSetupCommand(name: string, endpoint: string): string {
  name = name.trim(); endpoint = endpoint.trim();
  if (!validMcpIdentity(name) || name.startsWith("-") || name.includes(":")) throw new Error("Use a simple server name (letters, numbers, dots, underscores or hyphens).");
  if (endpoint.length > 2048 || /[\s'"`$;&|<>\\]/.test(endpoint)) throw new Error("Use an HTTPS MCP address without shell characters or embedded credentials.");
  let url: URL;
  try { url = new URL(endpoint); } catch { throw new Error("Enter a valid HTTPS MCP address."); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.port || !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(host) || /(?:\.localhost|\.local|\.internal|\.lan|\.home|\.test|\.invalid|\.example)$/.test(host)) throw new Error("Use a public HTTPS DNS host with no credentials, custom port, query or fragment. Configure authentication separately with the provider.");
  return `agy mcp add --type http '${name}' '${url.href}'`;
}
