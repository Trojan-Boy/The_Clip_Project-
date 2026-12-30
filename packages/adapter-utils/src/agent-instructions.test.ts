import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readConfiguredAgentInstructions } from "./agent-instructions.js";

describe("saved agent instruction reader", () => {
  let root: string;
  let entry: string;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "clip-instructions-unit-"));
    entry = path.join(root, "AGENTS.md");
    await fs.writeFile(entry, "# Specific role\nSynthetic role marker.", "utf8");
  });

  afterEach(async () => {
    const base = await fs.realpath(os.tmpdir());
    const actual = await fs.realpath(root);
    const relative = path.relative(base, actual);
    if (relative.startsWith("clip-instructions-unit-") && !relative.includes(path.sep)) {
      await fs.rm(actual, { recursive: true, force: true });
    }
  });

  it("reads a managed entry and no unconfigured file", async () => {
    expect(await readConfiguredAgentInstructions({})).toBe("");
    expect(await readConfiguredAgentInstructions({
      instructionsRootPath: root,
      instructionsEntryFile: "AGENTS.md",
      instructionsFilePath: entry,
    })).toContain("Synthetic role marker.");
  });

  it("reads legacy relative entries with an absolute configured cwd", async () => {
    expect(await readConfiguredAgentInstructions({
      cwd: root,
      instructionsFilePath: "AGENTS.md",
    })).toContain("Synthetic role marker.");
    await expect(readConfiguredAgentInstructions({ instructionsFilePath: "AGENTS.md" })).rejects.toThrow("absolute");
  });

  it("fails closed for missing, oversized and out-of-root entries", async () => {
    await expect(readConfiguredAgentInstructions({
      instructionsRootPath: root, instructionsFilePath: path.join(root, "missing.md"),
    })).rejects.toThrow();
    const nested = path.join(root, "nested");
    await fs.mkdir(nested);
    await expect(readConfiguredAgentInstructions({
      instructionsRootPath: nested, instructionsFilePath: entry,
    })).rejects.toThrow("within");
    await fs.writeFile(entry, Buffer.alloc(65537, "a"));
    await expect(readConfiguredAgentInstructions({ instructionsFilePath: entry })).rejects.toThrow("64 KiB");
  });
});