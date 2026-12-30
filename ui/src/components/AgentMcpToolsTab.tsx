import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Agent } from "@paperclipai/shared";
import { type McpToolAccess, type McpToolPolicy, type McpToolRule, type McpToolIdentity, validMcpIdentity } from "@paperclipai/adapter-utils";
import { api } from "../api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { AgentMcpConnections } from "./AgentMcpConnections";
import type { McpConnectionInventory } from "@paperclipai/adapter-utils/mcp-connection-inventory";

type Snapshot = { supported: boolean; policy: McpToolPolicy | null; tools: McpToolIdentity[]; connections?: McpConnectionInventory | null };
export function AgentMcpToolsTab({ agent }: { agent: Agent }) {
  const queryClient = useQueryClient();
  const key = ["agents", agent.id, "mcp-tools"];
  const endpoint = `/agents/${encodeURIComponent(agent.id)}/mcp-tools`;
  const query = useQuery({ queryKey: key, queryFn: () => api.get<Snapshot>(endpoint) });
  const [mode, setMode] = useState<"unmanaged" | McpToolPolicy["mode"]>("unmanaged");
  const [rules, setRules] = useState<McpToolRule[]>([]);
  const [server, setServer] = useState("");
  const [tool, setTool] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (query.data) { setMode(query.data.policy?.mode ?? "unmanaged"); setRules(query.data.policy?.rules ?? []); } }, [query.data?.policy, agent.id]);
  const save = useMutation({ mutationFn: () => api.patch<Snapshot>(endpoint, { policy: mode === "unmanaged" ? null : { mode, rules } }), onSuccess: (result) => { queryClient.setQueryData(key, result); setError(""); }, onError: (err) => setError(err instanceof Error ? err.message : "Could not save MCP rules") });
  function addRule(s: string, t: string, access: McpToolAccess = "review") {
    s = s.trim(); t = t.trim();
    if (!validMcpIdentity(s) || !validMcpIdentity(t)) { setError("Enter exact server and tool names. Wildcards are not supported."); return; }
    setError(""); setRules((old) => [...old.filter((r) => r.server !== s || r.tool !== t), {server:s,tool:t,access}]);
    if (mode !== "review_unlisted") setMode("review_unlisted");
    setServer(""); setTool("");
  }
  if (query.isLoading) return <p className="text-sm text-muted-foreground">Loading MCP tool catalog...</p>;
  if (query.isError) return <div className="space-y-2"><p className="text-sm text-destructive">MCP tools are unavailable. Restart the updated backend if required.</p><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button></div>;
  const data = query.data!;
  if (!data.supported) return <div className="max-w-3xl rounded-xl border border-border bg-card p-4 sm:p-5"><h2 className="font-semibold">Tools & MCP</h2><p className="mt-2 text-sm text-muted-foreground">Per-session MCP permissions are currently implemented for the Antigravity CLI adapter. This agent uses {agent.adapterType}. Its provider tools are not controlled by this panel.</p></div>;
  return <div className="max-w-4xl space-y-5">
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5"/><h2 className="text-lg font-semibold">Tools & MCP</h2></div><p className="text-sm text-muted-foreground">Board-managed permission rules for {agent.name}. Applied to each new Antigravity CLI session. Existing provider servers are not installed or authenticated by this panel.</p>
      <label className="text-sm font-medium block" htmlFor="mcp-policy-mode">Tool policy</label><select id="mcp-policy-mode" className="w-full max-w-lg rounded-md border border-border bg-background px-3 py-2 text-sm" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}><option value="unmanaged">Unmanaged (not restricted)</option><option value="block_all">Block all MCP tools</option><option value="review_unlisted">Specific tools (review unknown)</option></select>
      <p className="text-xs text-muted-foreground">Unmanaged uses provider defaults. Block all denies every MCP call. Specific rules deny unassigned discovered tools; unknown tools request review. This does not isolate built-in CLI tools or the OS, and local-trusted API mode is not a security boundary. No permission bypass.</p>
    </div>
    <AgentMcpConnections inventory={data.connections} tools={data.tools} refreshing={query.isFetching} refresh={() => void query.refetch()} chooseServer={(name) => { setServer(name); setTool(""); document.querySelector<HTMLInputElement>(`input[aria-label="MCP tool name"]`)?.focus(); }} />
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold">Assigned tools ({rules.length})</h3><Button variant="outline" size="sm" disabled={save.isPending} onClick={() => setMode("block_all")}>Block all</Button></div>
      {rules.length === 0 && <p className="text-sm text-muted-foreground">No exact MCP tool rules assigned.</p>}
      {rules.map((r) => <div key={`${r.server}/${r.tool}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"><div className="min-w-0"><p className="text-sm font-medium break-all">{r.tool}</p><p className="text-xs text-muted-foreground break-all">{r.server}</p></div><div className="flex items-center gap-2"><select aria-label={`Access for ${r.server}/${r.tool}`} className="rounded-md border border-border bg-background px-2 py-1 text-sm" value={r.access} onChange={(e)=>setRules(old=>old.map(x=>x.server===r.server&&x.tool===r.tool?{...x,access:e.target.value as McpToolAccess}:x))}><option value="review">Review</option><option value="allow">Allow</option><option value="deny">Deny</option></select><Button variant="ghost" size="sm" onClick={()=>setRules(old=>old.filter(x=>x.server!==r.server||x.tool!==r.tool))}>Remove</Button></div></div>)}
      <p className="text-xs text-muted-foreground">Allow auto-approves that exact MCP call; grant only reviewed, trusted tools. Deny wins over Allow.</p><div className="flex flex-wrap gap-2"><Input aria-label="MCP server name" placeholder="Server name" value={server} onChange={e=>setServer(e.target.value)} className="flex-1 min-w-[140px]"/><Input aria-label="MCP tool name" placeholder="Exact tool name" value={tool} onChange={e=>setTool(e.target.value)} className="flex-1 min-w-[140px]"/><Button variant="outline" onClick={()=>addRule(server,tool)}>Add tool rule</Button></div>
    </div>
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold">Discovered MCP tools</h3><Button variant="outline" size="sm" onClick={()=>void query.refetch()}><RefreshCw className="mr-1 h-3 w-3"/>Refresh</Button></div><p className="text-xs text-muted-foreground">Antigravity's cached tool schemas; entries may be stale and are not proof of an active connection. To connect a new server use the provider MCP manager first, then refresh.</p>{data.tools.length===0 && <p className="text-sm text-muted-foreground">No cached tools discovered.</p>}
      <div className="max-h-60 overflow-auto space-y-1">{data.tools.map((r)=><div key={`${r.server}/${r.tool}`} className="flex items-center justify-between gap-2 border-b border-border py-2"><div className="min-w-0"><p className="text-sm font-medium break-all">{r.tool}</p><p className="text-xs text-muted-foreground break-all">{r.server}</p></div><Button variant="outline" size="sm" disabled={rules.some(x=>x.server===r.server&&x.tool===r.tool)} onClick={()=>addRule(r.server,r.tool)}>Assign</Button></div>)}</div>
    </div>
    {error && <p role="alert" className="rounded border border-destructive/40 p-2 text-sm text-destructive">{error}</p>}
    <div className="flex items-center gap-3"><Button onClick={()=>save.mutate()} disabled={save.isPending}>{save.isPending?"Saving...":"Save tool policy"}</Button>{save.isSuccess && <span role="status" className="text-sm text-green-600">Saved for new runs</span>}</div>
  </div>;
}
