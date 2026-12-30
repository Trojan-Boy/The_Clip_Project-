import { execFile } from "node:child_process";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { validMcpIdentity } from "./mcp-tool-policy.js";

export type McpConfiguredServer = { name: string; state: "enabled" | "disabled" | "configured" };
export type McpConnectionInventory = {
  status: "available" | "unavailable";
  servers: McpConfiguredServer[];
  reason?: "command-unavailable" | "unrecognized-output";
};

// Native Antigravity list is human-readable. Only extract exact names and recognized
// transport/status columns; commands, endpoints, headers, diagnostics and raw output
// are never returned or logged. Unknown formats fail closed instead of implying health.
export function parseAntigravityMcpList(stdout: string): McpConnectionInventory {
  const lines = stdout.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (lines.length === 1 && /^No MCP servers configured\.?$/i.test(lines[0]!)) return { status: "available", servers: [] };
  const servers = new Map<string, McpConfiguredServer>();
  for (const line of lines) {
    if (/^(?:Configured MCP servers|MCP servers(?: configured)?)(?: \(\d+\))?:?$/i.test(line) || /^(?:Name|Server)\s+(?:Type|Transport|Status)\b/i.test(line) || /^[-= ]+$/.test(line)) continue;
    const match = /^(?:[-*]\s+)?([A-Za-z0-9_.:-]{1,128}?)\s*(?:[:\s]+)\s*(?:\((stdio|http|sse|enabled|disabled)\)|\[(stdio|http|sse|enabled|disabled)\]|(stdio|http|sse|enabled|disabled)(?=\s|$))(?:\s|:|$)/i.exec(line);
    if (!match || !validMcpIdentity(match[1])) return { status: "unavailable", servers: [], reason: "unrecognized-output" };
    const name = match[1];
    const marker = (match[2] ?? match[3] ?? match[4] ?? "").toLowerCase();
    // Only status adjacent to the recognized type field is used, never arbitrary command/URL arguments.
    const suffix = line.slice(match[0].length).trimStart();
    const explicitState = /^(?:\((enabled|disabled)\)|\[(enabled|disabled)\]|(enabled|disabled)(?=\s|$))/i.exec(suffix);
    const state = marker === "enabled" || marker === "disabled" ? marker : (explicitState?.[1] ?? explicitState?.[2] ?? explicitState?.[3])?.toLowerCase();
    servers.set(name, { name, state: state === "enabled" || state === "disabled" ? state : "configured" });
    if (servers.size > 200) return { status: "unavailable", servers: [], reason: "unrecognized-output" };
  }
  return servers.size ? { status: "available", servers: [...servers.values()].sort((a,b) => a.name.localeCompare(b.name)) } : { status: "unavailable", servers: [], reason: "unrecognized-output" };
}

const execFileAsync = promisify(execFile);
// Use only the native installed Windows binary, not a caller-supplied adapter command or PATH
// shim. `mcp list` is a provider configuration listing, not a network/health test.
export async function discoverAntigravityMcpConnections(): Promise<McpConnectionInventory> {
  if (process.platform !== "win32") return { status: "unavailable", servers: [], reason: "command-unavailable" };
  const home = homedir();
  const executable = path.join(home, "AppData", "Local", "agy", "bin", "agy.exe");
  try {
    const { stdout } = await execFileAsync(executable, ["mcp", "list"], { cwd: home, timeout: 5000, encoding: "utf8", maxBuffer: 64 * 1024, windowsHide: true });
    return parseAntigravityMcpList(stdout);
  } catch {
    return { status: "unavailable", servers: [], reason: "command-unavailable" };
  }
}
