import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ConnectorRoom } from "./ConnectorRoom";

vi.mock("@/context/CompanyContext", () => ({ useCompany: () => ({ selectedCompany: { name: "Fixture" } }) }));
vi.mock("@/context/BreadcrumbContext", () => ({ useBreadcrumbs: () => ({ setBreadcrumbs: vi.fn() }) }));
vi.mock("@/lib/router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => <a href={to} {...props}>{children}</a>,
}));
vi.mock("./McpConnections", () => ({
  McpConnections: ({ embedded }: { embedded: boolean }) => <div data-embedded-mcp={String(embedded)}>Native MCP inventory and agent policy</div>,
}));

describe("connector room page", () => {
  it("renders real navigation and embedded MCP entry point, not a fake connect workflow", () => {
    const html = renderToStaticMarkup(<ConnectorRoom />);
    expect(html).toContain("Plugin &amp; connector room");
    expect(html).toContain("GitHub");
    expect(html).toContain("Native connector unavailable");
    expect(html).toContain("Custom remote MCP");
    expect(html).toContain('href="/plugins-marketplace"');
    expect(html).toContain('href="/instance/settings/mcp-connections"');
    expect(html).toContain('href="/instance/settings/plugins"');
    expect(html).toContain('href="/personal-ai"');
    expect(html).toContain('data-embedded-mcp="true"');
    expect(html).not.toContain(">Connected<");
  });
});
