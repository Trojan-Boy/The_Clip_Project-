import { readdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { validMcpIdentity, type McpToolIdentity } from "./mcp-tool-policy.js";
// Schema names only: never read API keys, config values, or server endpoints.
export async function discoverAntigravityMcpTools(root = path.join(homedir(), ".gemini", "antigravity-cli", "mcp")): Promise<McpToolIdentity[]> {
  try {
    const servers = await readdir(root, { withFileTypes: true });
    const result: McpToolIdentity[] = [];
    for (const server of servers.filter((entry) => entry.isDirectory() && validMcpIdentity(entry.name)).slice(0,100)) {
      const files = await readdir(path.join(root, server.name), { withFileTypes: true });
      for (const file of files.filter((entry) => entry.isFile() && entry.name.endsWith(".json")).slice(0,200)) {
        const tool = file.name.slice(0,-5);
        if (validMcpIdentity(tool)) result.push({server:server.name,tool});
      }
    }
    return result.slice(0,1000);
  } catch { return []; }
}
