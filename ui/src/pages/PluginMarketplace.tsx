import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Box, Boxes, CheckCircle2, Puzzle, Search } from "lucide-react";
import { Link, useParams } from "@/lib/router";
import { useCompany } from "@/context/CompanyContext";
import { useBreadcrumbs } from "@/context/BreadcrumbContext";
import { useToast } from "@/context/ToastContext";
import { pluginsApi } from "@/api/plugins";
import { queryKeys } from "@/lib/queryKeys";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { canInstallMarketplaceCard, createMarketplaceCards, filterMarketplaceCards, MARKETPLACE_CATEGORIES, type CatalogCategory, type MarketplaceCard } from "@/lib/plugin-marketplace";

function cardStatus(card: MarketplaceCard) {
  if (card.installed) return card.installed.status === "ready" ? "Installed · Ready" : "Installed · " + card.installed.status;
  if (canInstallMarketplaceCard(card)) return "Compiled";
  return card.built?.buildState === "invalid" ? "Metadata invalid" : "Build required";
}

export function PluginMarketplace() {
  const { selectedCompany } = useCompany();
  const { setBreadcrumbs } = useBreadcrumbs();
  const { pushToast } = useToast();
  const { pluginKey } = useParams();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<"all" | CatalogCategory>("all");
  const [source, setSource] = useState<"all" | MarketplaceCard["source"]>("all");
  const [status, setStatus] = useState<"all" | "installed" | "available" | "build_required">("all");
  const [confirm, setConfirm] = useState(false);

  const catalog = useQuery({ queryKey: ["plugins", "marketplace"], queryFn: pluginsApi.marketplace });
  const installed = useQuery({ queryKey: queryKeys.plugins.all, queryFn: () => pluginsApi.list() });
  const cards = useMemo(() => createMarketplaceCards(catalog.data ?? [], installed.data ?? []), [catalog.data, installed.data]);
  const visible = filterMarketplaceCards(cards, { search, category, source, status });
  const selected = cards.find((card) => card.key === pluginKey);
  const install = useMutation({
    mutationFn: (card: MarketplaceCard) => {
      if (!canInstallMarketplaceCard(card) || !card.built) throw new Error("This package is not eligible for installation.");
      return pluginsApi.install({ packageName: card.built.localPath, isLocalPath: true });
    },
    onSuccess: (plugin) => {
      setConfirm(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.plugins.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.plugins.examples });
      queryClient.invalidateQueries({ queryKey: ["plugins", "marketplace"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.plugins.uiContributions });
      if (plugin.status === "ready") pushToast({ title: "Plugin installed and ready", tone: "success" });
      else pushToast({ title: "Plugin registered; review runtime status", body: plugin.lastError ?? plugin.status, tone: "info" });
    },
    onError: (err: Error) => pushToast({ title: "Installation failed", body: err.message, tone: "error" }),
  });

  useEffect(() => {
    setBreadcrumbs([
      { label: selectedCompany?.name ?? "Company", href: "/dashboard" },
      { label: "Plugins", href: "/plugins-marketplace" },
      ...(selected ? [{ label: selected.title }] : []),
    ]);
  }, [selectedCompany?.name, selected?.title, setBreadcrumbs]);

  useEffect(() => { setConfirm(false); }, [pluginKey]);

  if (catalog.isLoading || installed.isLoading) return <p className="p-4 text-sm text-muted-foreground">Loading plugin marketplace...</p>;
  if (catalog.isError || installed.isError) return <p className="p-4 text-sm text-destructive">Marketplace unavailable. Restart the updated server or check System plugins.</p>;

  if (pluginKey) {
    if (!selected) return <div className="space-y-4"><Button asChild variant="outline"><Link to="/plugins-marketplace"><ArrowLeft className="h-4 w-4" /> Marketplace</Link></Button><p>Plugin not found in the local marketplace.</p></div>;
    return (
      <div className="space-y-6 max-w-4xl">
        <Button asChild variant="ghost" size="sm"><Link to="/plugins-marketplace"><ArrowLeft className="h-4 w-4" /> Back to marketplace</Link></Button>
        <div className="flex items-start gap-4">
          <div className="rounded-2xl border bg-muted p-4"><Puzzle className="h-8 w-8" /></div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">{selected.title}</h1>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{MARKETPLACE_CATEGORIES[selected.category]}</Badge>
              <Badge variant="outline">{selected.source === "bundled" ? "Bundled example" : "Installed system plugin"}</Badge>
              <Badge variant="secondary">{cardStatus(selected)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{selected.description}</p>
          </div>
        </div>
        <Card><CardContent className="space-y-4 p-5">
          <h2 className="font-semibold">Plugin details</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted-foreground">Package</dt><dd className="break-all">{selected.packageName}</dd></div>
            <div><dt className="text-muted-foreground">Version</dt><dd>{selected.installed?.version ?? selected.built?.version ?? "Unknown"}</dd></div>
            <div><dt className="text-muted-foreground">Source</dt><dd>{selected.source === "bundled" ? "Local project checkout" : "Instance registry"}</dd></div>
            <div><dt className="text-muted-foreground">Scope</dt><dd>Instance-wide</dd></div>
          </dl>
          {selected.built && <p className="text-sm text-muted-foreground">{selected.built.buildMessage}</p>}
          {selected.installed ? (
            <div className="space-y-2">
              <h3 className="font-medium text-sm">Declared capabilities</h3>
              <div className="flex flex-wrap gap-2">{(selected.installed.manifestJson?.capabilities ?? []).map((capability) => <Badge variant="outline" key={capability}>{capability}</Badge>)}</div>
              <Button asChild><Link to={`/instance/settings/plugins/${selected.installed.id}`}>Open plugin settings</Link></Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Nothing has been installed or authorized. The manifest will be validated by the existing installer before activation; review code and capabilities before trusting a plugin.</p>
              <Button disabled={!canInstallMarketplaceCard(selected) || install.isPending} onClick={() => setConfirm(true)}>
                {canInstallMarketplaceCard(selected) ? "Review installation" : "Build required"}
              </Button>
            </div>
          )}
        </CardContent></Card>
        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent>
            <DialogHeader><DialogTitle>Install {selected.title}?</DialogTitle><DialogDescription>
              This explicitly installs instance-wide plugin code from the bundled checkout and may activate its declared capabilities. This is not merely a preview. Continue only after reviewing the code; no real agent task is started here.
            </DialogDescription></DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
              <Button disabled={!canInstallMarketplaceCard(selected) || install.isPending} onClick={() => install.mutate(selected)}>{install.isPending ? "Installing..." : "Confirm installation"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Boxes className="h-6 w-6 text-muted-foreground" /><h1 className="text-2xl font-semibold">Plugin marketplace</h1></div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild><Link to="/connectors">Connector room</Link></Button>
            <Button variant="outline" asChild><Link to="/instance/settings/mcp-connections">MCP connections</Link></Button>
            <Button variant="outline" asChild><Link to="/instance/settings/plugins">System plugins</Link></Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">Browse plugins actually available in this checkout or installed in your instance. Connector accounts are managed separately. No remote marketplace is fetched or automatically installed.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Catalog</p><p className="text-2xl font-semibold">{cards.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Installed</p><p className="text-2xl font-semibold">{cards.filter((card) => card.installed).length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Compiled and not installed</p><p className="text-2xl font-semibold">{cards.filter(canInstallMarketplaceCard).length}</p></CardContent></Card>
      </div>
      <div className="space-y-3">
        <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search marketplace" placeholder="Search plugins..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={category === "all" ? "default" : "outline"} onClick={() => setCategory("all")}>All categories</Button>
          {Object.entries(MARKETPLACE_CATEGORIES).map(([key, label]) => (
            <Button size="sm" key={key} variant={category === key ? "default" : "outline"} onClick={() => setCategory(key as CatalogCategory)}>{label}</Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="flex items-center gap-2">Source
            <select className="rounded-md border bg-background p-2" value={source} onChange={(event) => setSource(event.target.value as typeof source)}>
              <option value="all">All sources</option><option value="bundled">Bundled checkout</option><option value="installed">Installed only (other sources)</option>
            </select>
          </label>
          <label className="flex items-center gap-2">Status
            <select className="rounded-md border bg-background p-2" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="all">All statuses</option><option value="installed">Installed</option><option value="available">Compiled</option><option value="build_required">Build required</option>
            </select>
          </label>
        </div>
      </div>
      {visible.length === 0 ? <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No plugins match these filters.</div> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((card) => (
            <Link key={card.key} to={`/plugins-marketplace/${encodeURIComponent(card.key)}`} className="flex">
              <Card className="w-full transition-colors hover:border-primary">
                <CardContent className="space-y-3 p-4">
                  <div className="flex justify-between gap-3"><Box className="h-7 w-7 text-primary" />{card.installed?.status === "ready" && <CheckCircle2 className="h-5 w-5 text-green-600" />}</div>
                  <h2 className="font-semibold text-sm">{card.title}</h2>
                  <p className="text-xs text-muted-foreground line-clamp-2">{card.description}</p>
                  <div className="flex flex-wrap gap-1"><Badge variant="outline">{MARKETPLACE_CATEGORIES[card.category]}</Badge><Badge variant="secondary">{cardStatus(card)}</Badge></div>
                  <p className="text-xs text-muted-foreground break-all">{card.packageName}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Marketplace structure adapted from Paperclip's categorized gallery. Native cloud connector/OAuth providers require a separate connector runtime; this catalog only advertises local, discoverable packages.</p>
    </div>
  );
}
