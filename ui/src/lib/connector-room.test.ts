import { describe, expect, it } from "vitest";
import { applyCompanyPrefix, extractCompanyPrefixFromPath } from "./company-routes";
import { CONNECTOR_CATALOG, CONNECTOR_SETUP_LABELS, filterConnectorCatalog } from "./connector-room";

describe("connector room catalog", () => {
  it("preserves all original platform categories and adds the actual MCP setup path", () => {
    const ids = CONNECTOR_CATALOG.map((entry) => entry.id);
    expect(ids).toEqual(expect.arrayContaining(["github", "gitlab", "slack", "discord", "linear", "jira", "notion", "google_workspace", "figma", "vercel", "local_agent", "webhook", "remote_mcp"]));
    expect(CONNECTOR_CATALOG.find((entry) => entry.id === "remote_mcp")?.setup).toBe("remote_mcp");
  });
  it("never infers service authentication or connected state from a reference card", () => {
    const providerIds = ["github", "gitlab", "slack", "discord", "linear", "jira", "notion", "google_workspace", "figma", "vercel"];
    for (const id of providerIds) {
      const entry = CONNECTOR_CATALOG.find((item) => item.id === id)!;
      expect(entry.setup).toBe("reference_only");
      expect(CONNECTOR_SETUP_LABELS[entry.setup]).toBe("Native connector unavailable");
      expect(entry).not.toHaveProperty("status");
      expect(entry).not.toHaveProperty("endpoint");
    }
  });
  it("filters real setup paths, categories and search without auto-connecting anything", () => {
    expect(filterConnectorCatalog("", "all", true).map((entry) => entry.id)).toEqual(["remote_mcp", "local_agent", "webhook"]);
    expect(filterConnectorCatalog("", "design", false).map((entry) => entry.id)).toEqual(["figma"]);
    expect(filterConnectorCatalog("CODE repositories", "all", false).map((entry) => entry.id)).toEqual(["github"]);
    expect(filterConnectorCatalog("unlisted", "all", false)).toEqual([]);
  });
  it("keeps the room company-prefixed instead of treating its route as a company", () => {
    expect(extractCompanyPrefixFromPath("/connectors")).toBeNull();
    expect(applyCompanyPrefix("/connectors", "XYZ")).toBe("/XYZ/connectors");
  });
});
