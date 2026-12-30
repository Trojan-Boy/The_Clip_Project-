import express from "express";
import request from "supertest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pluginRoutes } from "../routes/plugins.js";
import * as marketplace from "./plugin-marketplace.js";
import type { BundledPluginSource } from "./plugin-marketplace.js";

let tmpDirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const folder of tmpDirs) rmSync(folder, { recursive: true, force: true });
  tmpDirs = [];
});

function fixture(compiled: boolean): BundledPluginSource {
  const root = mkdtempSync(path.join(os.tmpdir(), "clip-marketplace-fixture-"));
  tmpDirs.push(root);
  const source = {
    packageName: "@test/fixture",
    pluginKey: "paperclip-graph-search",
    displayName: "Graph fixture",
    description: "Fixture",
    localPath: root,
    tag: "example" as const,
  };
  writeFileSync(path.join(root, "package.json"), JSON.stringify({
    name: source.packageName, version: "1.0.0",
    paperclipPlugin: { manifest: "dist/manifest.js", worker: "dist/worker.js", ui: "dist/ui" },
  }));
  if (compiled) {
    mkdirSync(path.join(root, "dist", "ui"), { recursive: true });
    // Would throw if discovery ever imported executable plugin code.
    writeFileSync(path.join(root, "dist", "manifest.js"), "throw new Error('Must never execute');");
    writeFileSync(path.join(root, "dist", "worker.js"), "throw new Error('Must never execute');");
  }
  return source;
}

function appFor(board = true) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.actor = (board
      ? { type: "board", source: "local_implicit", userId: "board-1", companyIds: [], isInstanceAdmin: true, runId: null }
      : { type: "none" }) as typeof req.actor;
    next();
  });
  const installPlugin = vi.fn().mockRejectedValue(new Error("Installer must not be called in discovery"));
  app.use("/api", pluginRoutes({} as any, { installPlugin } as any));
  return { app, installPlugin };
}

describe("bundled plugin marketplace", () => {
  it("inspects compile artifacts and package identity without executing JS", () => {
    const result = marketplace.inspectBundledMarketplaceEntry(fixture(true));
    expect(result.buildState).toBe("compiled");
    expect(result.version).toBe("1.0.0");
    expect(result.source).toBe("bundled");
    expect(result.category).toBe("research");
  });

  it("distinguishes source-only and invalid packages", () => {
    const source = fixture(false);
    expect(marketplace.inspectBundledMarketplaceEntry(source).buildState).toBe("source_only");
    expect(marketplace.inspectBundledMarketplaceEntry({ ...source, packageName: "wrong-package" }).buildState).toBe("invalid");
  });

  it("rejects path traversal when resolving build artifacts", () => {
    const source = fixture(true);
    writeFileSync(path.join(source.localPath, "package.json"), JSON.stringify({
      name: source.packageName, version: "1.0.0",
      paperclipPlugin: { manifest: "../outside.js", worker: "dist/worker.js" },
    }));
    expect(marketplace.inspectBundledMarketplaceEntry(source).buildState).not.toBe("compiled");
  });

  it("lists categorized real bundled entries through board-only routes and never installs", async () => {
    const { app, installPlugin } = appFor();
    const result = await request(app).get("/api/plugins/marketplace");
    expect(result.status).toBe(200);
    expect(result.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ packageName: "@paperclipai/plugin-hello-world-example", source: "bundled", category: "workspace" }),
      expect.objectContaining({ packageName: "@paperclipai/plugin-rag-memory", source: "bundled", category: "research" }),
    ]));
    expect((await request(app).get("/api/plugins/examples")).body).toEqual(result.body);
    expect(installPlugin).not.toHaveBeenCalled();
    expect((await request(appFor(false).app).get("/api/plugins/marketplace")).status).toBe(403);
  });

  it("blocks source-only bundled installs before the existing installer can execute", async () => {
    const realInspect = marketplace.inspectBundledMarketplaceEntry;
    vi.spyOn(marketplace, "inspectBundledMarketplaceEntry").mockImplementation((source) => ({
      ...realInspect(source), buildState: "source_only",
    }));
    const { app, installPlugin } = appFor();
    const catalog = await request(app).get("/api/plugins/marketplace");
    const item = catalog.body[0];
    expect(item.buildState).toBe("source_only");
    const result = await request(app).post("/api/plugins/install").send({
      packageName: item.localPath, isLocalPath: true,
    });
    expect(result.status).toBe(400);
    expect(result.body.error).toContain("requires a verified build");
    expect(installPlugin).not.toHaveBeenCalled();
  });
});
