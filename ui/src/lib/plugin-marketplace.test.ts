import { describe, expect, it } from "vitest";
import type { PluginRecord } from "@paperclipai/shared";
import type { PluginMarketplaceEntry } from "../api/plugins";
import { applyCompanyPrefix, extractCompanyPrefixFromPath } from "./company-routes";
import { canInstallMarketplaceCard, createMarketplaceCards, filterMarketplaceCards } from "./plugin-marketplace";

const compiled: PluginMarketplaceEntry = {
  source: "bundled", buildState: "compiled", version: "1.0.0", buildMessage: "Found",
  category: "workspace", tag: "example", packageName: "fixture.a", pluginKey: "a",
  description: "File browser for projects", displayName: "Workspace browser", localPath: "fixture",
};
const sourceOnly: PluginMarketplaceEntry = { ...compiled, pluginKey: "b", packageName: "fixture.b", displayName: "Research", description: "Knowledge retrieval", category: "research", buildState: "source_only" };
const installed = { id: "id-c", pluginKey: "c", packageName: "fixture.c", categories: ["connector"], status: "ready", manifestJson: { displayName: "External connector", description: "Connector" } } as unknown as PluginRecord;
const filters = { search: "", category: "all", source: "all", status: "all" } as const;

describe("plugin marketplace cards", () => {
  it("combines bundled and actually installed packages without duplicating keys", () => {
    const same = { ...installed, pluginKey: "a" };
    const cards = createMarketplaceCards([compiled], [same, installed]);
    expect(cards.map((card) => card.key)).toEqual(["a", "c"]);
    expect(cards[0]?.installed).toBe(same);
    expect(cards[1]?.category).toBe("integration");
  });
  it("does not present install actions for source-only or installed packages", () => {
    const cards = createMarketplaceCards([compiled, sourceOnly], [installed]);
    expect(cards.map(canInstallMarketplaceCard)).toEqual([true, false, false]);
  });
  it("filters category, source, status and multi-word search without inventing apps", () => {
    const cards = createMarketplaceCards([compiled, sourceOnly], [installed]);
    expect(filterMarketplaceCards(cards, { ...filters, category: "research" }).map((card) => card.key)).toEqual(["b"]);
    expect(filterMarketplaceCards(cards, { ...filters, source: "installed" }).map((card) => card.key)).toEqual(["c"]);
    expect(filterMarketplaceCards(cards, { ...filters, status: "available" }).map((card) => card.key)).toEqual(["a"]);
    expect(filterMarketplaceCards(cards, { ...filters, status: "build_required" }).map((card) => card.key)).toEqual(["b"]);
    expect(filterMarketplaceCards(cards, { ...filters, search: "PROJECTS browser" }).map((card) => card.key)).toEqual(["a"]);
    expect(filterMarketplaceCards(cards, { ...filters, search: "does not exist" })).toEqual([]);
  });
  it("preserves company-prefixed marketplace detail navigation", () => {
    expect(extractCompanyPrefixFromPath("/plugins-marketplace/a")).toBeNull();
    expect(applyCompanyPrefix("/plugins-marketplace/a", "XYZ")).toBe("/XYZ/plugins-marketplace/a");
  });
});
