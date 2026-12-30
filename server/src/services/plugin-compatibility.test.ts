import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { pluginLoader, resolvePluginHostVersion } from "./plugin-loader.js";
import { healthRoutes } from "../routes/health.js";
import { serverVersion } from "../version.js";
import { pluginRoutes } from "../routes/plugins.js";

const manifest = {
  id: "paperclip.compatibility-test",
  apiVersion: 1,
  version: "1.0.0",
  displayName: "Test plugin",
  description: "Manifest preflight fixture",
  author: "Paperclip",
  categories: ["ui"],
  capabilities: ["ui.dashboardWidget.register"],
  entrypoints: { worker: "./dist/worker.js", ui: "./dist/ui" },
  ui: {
    slots: [{
      type: "dashboardWidget",
      id: "test-widget",
      displayName: "Test widget",
      exportName: "TestWidget",
    }],
  },
};

function appFor(board = true) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.actor = (board
      ? { type: "board", source: "local_implicit", userId: "board-1", companyIds: [], isInstanceAdmin: true, runId: null }
      : { type: "none" }) as typeof req.actor;
    next();
  });
  // The real loader is configured with a host version; no DB methods or
  // runtime process services are called by compatibility routes.
  const db = {} as any;
  const loader = pluginLoader(db, {}, { instanceInfo: { instanceId: "fixture", hostVersion: resolvePluginHostVersion() } } as any);
  app.use("/api", pluginRoutes(db, loader));
  return app;
}

describe("plugin compatibility preflight", () => {
  it("discovers the actually supported host API and capabilities", async () => {
    const res = await request(appFor()).get("/api/plugins/compatibility");
    expect(res.status).toBe(200);
    expect(res.body.hostVersion).toBe(serverVersion);
    expect(res.body.supportedApiVersions).toEqual([1]);
    expect(res.body.sdkRange).toBe("1.x");
    expect(res.body.capabilities).toContain("ui.dashboardWidget.register");
  });

  it("uses the same default version as the health route and honors an explicit override", async () => {
    const healthApp = express();
    healthApp.use("/health", healthRoutes());
    const health = await request(healthApp).get("/health");
    const plugin = await request(appFor()).get("/api/plugins/compatibility");
    expect(health.status).toBe(200);
    expect(plugin.body.hostVersion).toBe(health.body.version);
    expect(plugin.body.hostVersion).not.toBe("0.0.0");
    expect(resolvePluginHostVersion("1.2.3")).toBe("1.2.3");
  });

  it("checks a compatible manifest and lists requested capabilities without installation", async () => {
    const res = await request(appFor()).post("/api/plugins/compatibility/check").send({ manifest });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ compatible: true, errors: [], capabilities: manifest.capabilities });
  });

  it("rejects unsupported API, unsupported fields, missing capabilities, and newer host requirements", async () => {
    const fixtures = [
      { ...manifest, apiVersion: 9 },
      { ...manifest, sdkVersion: "2.0.0" },
      { ...manifest, capabilities: ["issues.read"] },
      { ...manifest, minimumHostVersion: "2026.1221.0" },
      { ...manifest, capabilities: ["connectors.provide"] },
    ];
    for (const input of fixtures) {
      const res = await request(appFor()).post("/api/plugins/compatibility/check").send({ manifest: input });
      expect(res.status).toBe(200);
      expect(res.body.compatible).toBe(false);
      expect(res.body.errors.length).toBeGreaterThan(0);
    }
  });

  it("handles malformed input without installing or contacting any plugin", async () => {
    const res = await request(appFor()).post("/api/plugins/compatibility/check").send({ manifest: null });
    expect(res.status).toBe(200);
    expect(res.body.compatible).toBe(false);
  });

  it("requires board access for both endpoints", async () => {
    expect((await request(appFor(false)).get("/api/plugins/compatibility")).status).toBe(403);
    expect((await request(appFor(false)).post("/api/plugins/compatibility/check").send({ manifest })).status).toBe(403);
  });
});