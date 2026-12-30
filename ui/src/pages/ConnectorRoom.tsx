import { useEffect, useState } from "react";
import {
  BookOpen, Cable, Github, Grid, Laptop, Mail, MessageSquare, PenTool,
  Plug, Puzzle, Search, Slack, Triangle, Trello, Webhook, type LucideIcon,
} from "lucide-react";
import { Link } from "@/lib/router";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useCompany } from "@/context/CompanyContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  CONNECTOR_CATEGORIES, CONNECTOR_SETUP_LABELS, filterConnectorCatalog,
  type ConnectorCategory, type ConnectorCatalogEntry,
} from "@/lib/connector-room";
import { McpConnections } from "./McpConnections";

const ICONS: Record<string, { Icon: LucideIcon; color: string }> = {
  github: { Icon: Github, color: "bg-zinc-800 text-white" },
  gitlab: { Icon: Github, color: "bg-orange-600 text-white" },
  slack: { Icon: Slack, color: "bg-violet-600 text-white" },
  discord: { Icon: MessageSquare, color: "bg-indigo-600 text-white" },
  linear: { Icon: Grid, color: "bg-slate-800 text-white" },
  jira: { Icon: Trello, color: "bg-blue-600 text-white" },
  notion: { Icon: BookOpen, color: "bg-zinc-800 text-white" },
  google_workspace: { Icon: Mail, color: "bg-red-600 text-white" },
  figma: { Icon: PenTool, color: "bg-fuchsia-600 text-white" },
  vercel: { Icon: Triangle, color: "bg-zinc-800 text-white" },
  remote_mcp: { Icon: Cable, color: "bg-cyan-700 text-white" },
  local_agent: { Icon: Laptop, color: "bg-teal-700 text-white" },
  webhook: { Icon: Webhook, color: "bg-purple-700 text-white" },
};

function ConnectorCard({ item }: { item: ConnectorCatalogEntry }) {
  const { Icon, color } = ICONS[item.id] ?? { Icon: Plug, color: "bg-muted" };
  return (
    <Card className="flex flex-col transition-colors hover:border-primary/60">
      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>
          <Badge variant={item.setup === "reference_only" ? "secondary" : "outline"} className="whitespace-normal text-right">
            {CONNECTOR_SETUP_LABELS[item.setup]}
          </Badge>
        </div>
        <div className="space-y-1">
          <h3 className="font-semibold">{item.name}</h3>
          <p className="text-xs text-muted-foreground">{CONNECTOR_CATEGORIES[item.category]}</p>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </div>
        {item.setup === "reference_only" && (
          <p className="text-xs text-muted-foreground">Catalog reference only. No native authorization or account sync is implemented. A compatible trusted MCP server may be set up separately, if available.</p>
        )}
        <div className="mt-auto pt-2">
          {item.setup === "local_operator" ? (
            <Button size="sm" variant="outline" asChild><Link to="/personal-ai">Open Personal AI</Link></Button>
          ) : item.setup === "plugin_webhook" ? (
            <Button size="sm" variant="outline" asChild><Link to="/instance/settings/plugins">Review system plugins</Link></Button>
          ) : (
            <Button size="sm" variant="outline" asChild><a href="#connector-mcp-setup">{item.setup === "remote_mcp" ? "Manage MCP setup" : "Review MCP setup options"}</a></Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Plugin and connector room — catalog reference and real native MCP inventory are intentionally separate. */
export function ConnectorRoom() {
  const { selectedCompany } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ConnectorCategory | "all">("all");
  const [supportedOnly, setSupportedOnly] = useState(false);

  useEffect(() => {
    setBreadcrumbs([{ label: selectedCompany?.name ?? "Company", href: "/dashboard" }, { label: "Connectors" }]);
  }, [selectedCompany?.name, setBreadcrumbs]);

  const visible = filterConnectorCatalog(search, category, supportedOnly);
  return (
    <div className="max-w-6xl space-y-7">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Plug className="h-6 w-6 text-primary" /><h1 className="text-2xl font-semibold">Plugin & connector room</h1></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild><Link to="/plugins-marketplace"><Puzzle className="h-4 w-4" /> Plugin marketplace</Link></Button>
            <Button variant="outline" asChild><Link to="/instance/settings/plugins">System plugins</Link></Button>
            <Button variant="outline" asChild><Link to="/instance/settings/mcp-connections">MCP connections</Link></Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Browse integrations and their real setup paths. A catalog entry is not a connected account, and configured MCP names do not prove authentication, network health or agent access.</p>
      </header>
      <section aria-label="Platform catalog" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Platform catalog</h2>
          <Badge variant="outline">{visible.length} catalog entries</Badge>
        </div>
        <div className="relative max-w-lg"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search platforms" placeholder="Search platforms..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant={category === "all" ? "default" : "outline"} onClick={() => setCategory("all")}>All integrations</Button>
          {Object.entries(CONNECTOR_CATEGORIES).map(([key, name]) => (
            <Button key={key} size="sm" variant={category === key ? "default" : "outline"} onClick={() => setCategory(key as ConnectorCategory)}>{name}</Button>
          ))}
          <label className="ml-auto inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={supportedOnly} onChange={(event) => setSupportedOnly(event.target.checked)} /> Setup paths only</label>
        </div>
        {visible.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No platforms match the search or category.</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map((item) => <ConnectorCard key={item.id} item={item} />)}</div>
        )}
      </section>
      <section id="connector-mcp-setup" className="scroll-mt-4 space-y-3">
        <McpConnections embedded />
      </section>
    </div>
  );
}
