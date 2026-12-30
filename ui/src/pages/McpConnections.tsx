import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Cable } from "lucide-react";
import { useCompany } from "../context/CompanyContext";
import { useBreadcrumbs } from "../context/BreadcrumbContext";
import { agentsApi } from "../api/agents";
import { queryKeys } from "../lib/queryKeys";
import { AgentMcpToolsTab } from "../components/AgentMcpToolsTab";

/** Central navigation to provider inventory and the existing per-agent authorization UI. */
export function McpConnections({ embedded = false }: { embedded?: boolean } = {}) {
  const { companies, selectedCompanyId, loading } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [companyId, setCompanyId] = useState("");
  const [agentId, setAgentId] = useState("");
  const scopedCompanyId = embedded ? selectedCompanyId : companyId;
  const activeCompanyId = companies.some((company) => company.id === scopedCompanyId)
    ? scopedCompanyId!
    : companies.some((company) => company.id === selectedCompanyId) ? selectedCompanyId! : "";
  useEffect(() => {
    if (!embedded) setBreadcrumbs([{ label: "Instance Settings" }, { label: "MCP connections" }]);
  }, [embedded, setBreadcrumbs]);
  const agents = useQuery({
    queryKey: queryKeys.agents.list(activeCompanyId),
    queryFn: () => agentsApi.list(activeCompanyId),
    enabled: Boolean(activeCompanyId),
  });
  const available = (agents.data ?? []).filter((agent) => agent.status !== "terminated");
  const selected = available.find((agent) => agent.id === agentId);
  return (
    <main className="max-w-5xl space-y-5">
      <header className="space-y-2">
        <div className="flex items-center gap-2"><Cable className="h-5 w-5 text-muted-foreground" /><h1 className="text-xl font-semibold">MCP connections</h1></div>
        <p className="text-sm text-muted-foreground">Review provider configuration and assign exact MCP tool permissions to a specific agent. Configuration is not proof of a live authenticated connection. This page does not run or install external servers automatically.</p>
      </header>
      <section className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h2 className="font-semibold">Select an agent</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">Company
            <select aria-label="Company" disabled={embedded} className="block w-full rounded-md border border-border bg-background px-3 py-2" value={activeCompanyId} onChange={(event) => { setCompanyId(event.target.value); setAgentId(""); }}>
              <option value="">Choose company</option>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.name} ({company.issuePrefix})</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">Agent
            <select aria-label="Agent" className="block w-full rounded-md border border-border bg-background px-3 py-2" disabled={!activeCompanyId || agents.isLoading} value={selected?.id ?? ""} onChange={(event) => setAgentId(event.target.value)}>
              <option value="">Choose agent</option>
              {available.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} ({agent.adapterType})</option>)}
            </select>
          </label>
        </div>
        {loading || agents.isLoading ? <p className="text-xs text-muted-foreground">Loading agents…</p> : agents.isError ? <p role="alert" className="text-sm text-destructive">Could not load agents for this company.</p> : !selected ? <p className="text-xs text-muted-foreground">Choose an agent to review or change its own MCP policy. No permission changes are made by selecting it.</p> : null}
      </section>
      {selected && <AgentMcpToolsTab key={selected.id} agent={selected} />}
    </main>
  );
}