import type { PluginRecord } from "@paperclipai/shared";
import type { PluginMarketplaceEntry } from "../api/plugins";

export type CatalogCategory = PluginMarketplaceEntry["category"] | "integration" | "other";
export type MarketplaceCard = {
  key: string;
  title: string;
  description: string;
  packageName: string;
  category: CatalogCategory;
  source: "bundled" | "installed";
  built: PluginMarketplaceEntry | null;
  installed: PluginRecord | null;
};

export const MARKETPLACE_CATEGORIES: Record<CatalogCategory, string> = {
  workspace: "Workspace",
  research: "Research & knowledge",
  coordination: "Coordination",
  developer: "Developer tools",
  integration: "Integrations",
  other: "Other",
};

export function createMarketplaceCards(bundled: readonly PluginMarketplaceEntry[], installed: readonly PluginRecord[]): MarketplaceCard[] {
  const cards = bundled.map((entry): MarketplaceCard => ({
    key: entry.pluginKey,
    title: entry.displayName,
    description: entry.description,
    packageName: entry.packageName,
    category: entry.category,
    source: "bundled",
    built: entry,
    installed: installed.find((plugin) => plugin.pluginKey === entry.pluginKey) ?? null,
  }));
  const known = new Set(cards.map((card) => card.key));
  for (const plugin of installed) {
    if (known.has(plugin.pluginKey)) continue;
    const category: CatalogCategory = plugin.categories.includes("connector")
      ? "integration"
      : plugin.categories.includes("workspace")
        ? "workspace"
        : plugin.categories.includes("automation")
          ? "coordination"
          : "other";
    cards.push({
      key: plugin.pluginKey,
      title: plugin.manifestJson?.displayName ?? plugin.packageName,
      description: plugin.manifestJson?.description ?? "Installed system plugin",
      packageName: plugin.packageName,
      category,
      source: "installed",
      built: null,
      installed: plugin,
    });
  }
  return cards;
}

export function filterMarketplaceCards(cards: readonly MarketplaceCard[], filters: {
  search: string;
  category: "all" | CatalogCategory;
  source: "all" | MarketplaceCard["source"];
  status: "all" | "installed" | "available" | "build_required";
}) {
  const words = filters.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (filters.category !== "all" && filters.category !== card.category) return false;
    if (filters.source !== "all" && filters.source !== card.source) return false;
    if (filters.status === "installed" && !card.installed) return false;
    if (filters.status === "available" && (card.installed || card.built?.buildState !== "compiled")) return false;
    if (filters.status === "build_required" && (card.installed || card.built?.buildState === "compiled")) return false;
    const haystack = [card.title, card.description, card.packageName, MARKETPLACE_CATEGORIES[card.category]].join(" ").toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export function canInstallMarketplaceCard(card: MarketplaceCard) {
  return !card.installed && card.built?.buildState === "compiled";
}
