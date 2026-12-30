import { useState } from "react";
import type { McpConnectionInventory } from "@paperclipai/adapter-utils/mcp-connection-inventory";
import { generateAntigravityMcpSetupCommand } from "@paperclipai/adapter-utils/mcp-connection-setup";
import type { McpToolIdentity } from "@paperclipai/adapter-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, RefreshCw } from "lucide-react";

export function AgentMcpConnections({ inventory, tools, refresh, refreshing, chooseServer }: { inventory?: McpConnectionInventory | null; tools: McpToolIdentity[]; refresh: () => void; refreshing: boolean; chooseServer: (name: string) => void }) {
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [command, setCommand] = useState("");
  const [message, setMessage] = useState("");
  const servers = inventory?.servers ?? [];
  const cacheOnly = [...new Set(tools.map((tool) => tool.server))].filter(name => !servers.some(server => server.name === name)).sort();
  const prepare = () => { setCommand(""); setMessage(""); try {setCommand(generateAntigravityMcpSetupCommand(name, endpoint));} catch (e) {setMessage(e instanceof Error ? e.message : "Invalid connection details");} };
  const copy = async () => { try {await navigator.clipboard.writeText(command);setMessage("Command copied. Run it yourself in PowerShell, then refresh.");} catch {setMessage("Clipboard unavailable. Select and copy the command manually.");} };
  return <section className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">MCP server connections</h3><p className="text-xs text-muted-foreground">Antigravity CLI provider configuration, not a managed Paperclip gateway.</p></div><Button variant="outline" size="sm" disabled={refreshing} onClick={refresh}><RefreshCw className="mr-1 h-3 w-3"/>Refresh connections</Button></div>
    {inventory?.status !== "available" && <p role="status" className="text-sm text-muted-foreground">{inventory?.reason === "unrecognized-output" ? "The provider returned an unrecognized inventory format. Check its native MCP manager." : "The native provider inventory could not be read. Check that the installed Antigravity CLI is available."} Cached schemas are not evidence of a connection.</p>}
    {inventory?.status === "available" && servers.length === 0 && <p className="text-sm text-muted-foreground">No MCP servers are currently configured in the native CLI.</p>}
    {servers.map(server => <div key={server.name} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"><div><p className="text-sm font-medium break-all">{server.name}</p><p className="text-xs text-muted-foreground">{tools.filter(t => t.server === server.name).length} cached tools · connection health not checked</p></div><div className="flex flex-wrap items-center gap-2"><span className="text-xs rounded border border-border px-2 py-1 capitalize">{server.state}</span><Button variant="outline" size="sm" disabled={server.state === "disabled"} onClick={() => chooseServer(server.name)}>Assign exact tool</Button></div></div>)}
    {cacheOnly.length > 0 && <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">Cached or provider-only entries (not verified connections)</p>{cacheOnly.map(server => <p key={server} className="text-sm break-all">{server} <span className="text-xs text-muted-foreground">· {tools.filter(t => t.server === server).length} cached tools</span></p>)}</div>}
    <details className="rounded-lg border border-border p-3 space-y-3"><summary className="cursor-pointer text-sm font-medium">Connect your own remote MCP server</summary>
      <p className="text-sm text-muted-foreground">This installed CLI supports native provider-wide registration, not session-scoped server creation. Registration is a separate, explicit action. Only connect trusted providers you are authorized to use. The form generates a command locally; it does not execute it or contact any server.</p>
      <div className="flex flex-wrap gap-2"><Input aria-label="Connection server name" placeholder="Trusted server name" value={name} onChange={e => {setName(e.target.value);setCommand("");setMessage("");}} className="flex-1 min-w-[140px]"/><Input aria-label="Remote MCP HTTPS endpoint" placeholder="https://provider.example.com/mcp" value={endpoint} onChange={e => {setEndpoint(e.target.value);setCommand("");setMessage("");}} className="flex-[2] min-w-[180px]"/><Button variant="outline" onClick={prepare}>Prepare command</Button></div>
      {command && <div className="flex items-start gap-2 rounded bg-muted p-2"><code className="min-w-0 flex-1 text-xs break-all select-all">{command}</code><Button size="sm" variant="ghost" onClick={() => void copy()}><Copy className="h-4 w-4"/> Copy</Button></div>}
      {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
      <ol className="list-decimal pl-5 text-xs text-muted-foreground space-y-1"><li>Run the generated command in PowerShell if you want a provider-wide registration.</li><li>If authentication is needed, use the provider's own documented configuration and sign-in flow. Do not paste API keys into this panel.</li><li>Refresh here to inspect native configuration; cached tool schemas may appear after provider-side setup. Use the exact tool names to assign or deny permissions to this agent for new runs.</li></ol>
      <p className="text-xs text-amber-600">Registration itself does not establish per-agent isolation. Unmanaged agents may see globally configured servers. Use review or block-all policies for agents that should not access them.</p>
    </details>
  </section>;
}
