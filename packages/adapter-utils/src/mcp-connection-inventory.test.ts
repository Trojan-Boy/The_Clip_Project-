import { describe, expect, it } from "vitest";
import { parseAntigravityMcpList } from "./mcp-connection-inventory.js";
import { generateAntigravityMcpSetupCommand } from "./mcp-connection-setup.js";

describe("native MCP connection inventory", () => {
  it("understands the installed CLI empty-list message", () => {
    expect(parseAntigravityMcpList("No MCP servers configured.\n")).toEqual({status:"available", servers:[]});
  });
  it("returns only recognized names and status, dropping command/URI/header data", () => {
    const result = parseAntigravityMcpList("Configured MCP servers:\nalpha (http) [enabled]: https://host.invalid/?secret=SUPERSECRET\nbeta [stdio] disabled npx --token HIDDENTOKEN\ngamma: http https://host.invalid/mcp\n");
    expect(result).toEqual({status:"available", servers:[{name:"alpha",state:"enabled"},{name:"beta",state:"disabled"},{name:"gamma",state:"configured"}]});
    expect(JSON.stringify(result)).not.toMatch(/SUPERSECRET|HIDDENTOKEN|host\.invalid|npx/);
  });
  it("returns no potentially sensitive raw diagnostic or partial inventory for unknown formats", () => {
    const result = parseAntigravityMcpList("alpha (http)\nError: Could not connect to https://host.invalid?token=SECRET\n");
    expect(result).toEqual({status:"unavailable", servers:[], reason:"unrecognized-output"});
    expect(JSON.stringify(result)).not.toContain("SECRET");
  });
});
describe("copy-only native MCP setup", () => {
  it("produces an explicit official CLI command without invoking anything", () => {
    expect(generateAntigravityMcpSetupCommand("example-provider", "https://provider.example.com/mcp")).toBe("agy mcp add --type http 'example-provider' 'https://provider.example.com/mcp'");
  });
  it.each(["http://provider.example.com/mcp", "https://127.0.0.1/mcp", "https://localhost/mcp", "https://service.internal/mcp", "https://user:token@provider.example.com/mcp", "https://provider.example.com/mcp?token=secret", "https://provider.example.com/mcp#secret", "https://provider.example.com:444/mcp", "https://provider.example.com/x' ; calc", "https://provider.example.com/$($x)"])("rejects unsupported or sensitive endpoint %s", endpoint => {
    expect(() => generateAntigravityMcpSetupCommand("example-provider", endpoint)).toThrow();
  });
  it.each(["*", "--help", "foo;bar", "foo'", "foo:bar", "foo bar"])("rejects unsafe name %s", name => {
    expect(() => generateAntigravityMcpSetupCommand(name, "https://provider.example.com/mcp")).toThrow();
  });
});
