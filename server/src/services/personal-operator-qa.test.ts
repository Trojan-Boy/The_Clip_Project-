import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb, getEmbeddedPostgresTestSupport, startEmbeddedPostgresTestDatabase } from "@paperclipai/db";
import { personalOperatorRoutes } from "../routes/personal-operator.js";
import { errorHandler } from "../middleware/error-handler.js";
import { checkPersonalOperatorDaemon, executePersonalOperatorLocalDemo, personalOperatorService, summarizeDaemonHealth } from "./personal-operator.js";

function appFor(db: Parameters<typeof personalOperatorRoutes>[0], actor = "fixture-board") {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.actor = (actor
      ? { type: "board", source: "local_implicit", userId: actor, companyIds: [], isInstanceAdmin: true, runId: null }
      : { type: "none" }) as typeof req.actor;
    next();
  });
  app.use("/api", personalOperatorRoutes(db));
  app.use(errorHandler);
  return app;
}

describe("personal operator safe demo and health", () => {
  it("actually executes a fixed deterministic text normalization, no provider", () => {
    const result = executePersonalOperatorLocalDemo();
    expect(result.status).toBe("succeeded");
    expect(result.summary).toContain("LOCAL_DEMO_OK");
    expect(result.summary).toContain("kaleidoscope local demo");
  });

  it("requires a board and rejects any arbitrary demo request payload before writing", async () => {
    const insert = vi.fn();
    const db = { insert } as any;
    expect((await request(appFor(db, "")).post("/api/personal-operator/demo").send({})).status).toBe(403);
    expect((await request(appFor(db)).post("/api/personal-operator/demo").send({ prompt: "arbitrary" })).status).toBe(400);
    expect(insert).not.toHaveBeenCalled();
  });

  it("persists the actual completed result instead of pretending a model executed", async () => {
    const values = vi.fn((input) => ({ returning: async () => [{ id: "demo-record", ...input }] }));
    const db = { insert: vi.fn(() => ({ values })) } as any;
    const res = await request(appFor(db)).post("/api/personal-operator/demo").send({});
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ userId: "fixture-board", companyId: null, sessionId: null, adapterType: "local_demo", status: "succeeded" });
    expect(res.body.summary).toContain("LOCAL_DEMO_OK");
    expect(values).toHaveBeenCalledTimes(1);
  });

  it("accepts only recognized daemon health shape and returns a redacted capability summary", () => {
    expect(summarizeDaemonHealth({ ok: true })).toMatchObject({ ok: false, reason: "unrecognized" });
    const result = summarizeDaemonHealth({
      ok: true, host: "127.0.0.1", port: 3177, platform: "win32",
      desktopControl: "windows-user32", screenshotVision: "screenshot_png", auth: "disabled",
      secret: "fixture-secret", privateMessage: "never returned",
    });
    expect(result).toEqual({ ok: true, daemon: { auth: "disabled", desktopMouse: true, screenshotCapture: true } });
  });

  it("never follows redirects, contacts external hosts or treats arbitrary services as healthy", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    expect(await checkPersonalOperatorDaemon("http://127.0.0.1:3177", fetcher as any)).toMatchObject({ ok: false, reason: "unrecognized" });
    expect(fetcher).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ redirect: "error" }));
    const noFetch = vi.fn();
    await expect(checkPersonalOperatorDaemon("https://example.com", noFetch as any)).rejects.toThrow();
    await expect(checkPersonalOperatorDaemon("http://user:password@127.0.0.1:3177", noFetch as any)).rejects.toThrow();
    expect(noFetch).not.toHaveBeenCalled();
  });
});

const support = await getEmbeddedPostgresTestSupport();
if (!support.supported) console.warn("Isolated embedded Postgres unsupported:", support.reason);
const describePostgres = support.supported ? describe : describe.skip;

describePostgres("personal operator additive migration and persisted demo", () => {
  let tempDb: Awaited<ReturnType<typeof startEmbeddedPostgresTestDatabase>>;
  let db: ReturnType<typeof createDb>;
  beforeAll(async () => {
    tempDb = await startEmbeddedPostgresTestDatabase("kaleidoscope-personal-operator-qa-");
    db = createDb(tempDb.connectionString);
  }, 60_000);
  afterAll(async () => {
    await db?.$client.end();
    await tempDb?.cleanup();
  }, 60_000);

  it("restores all existing profile/permissions/history routes, persists the demo, and isolates users", async () => {
    const app = appFor(db);
    const profile = await request(app).get("/api/personal-operator/profile");
    expect(profile.status).toBe(200);
    expect(profile.body.enabled).toBe(false);
    expect((await request(app).get("/api/personal-operator/permissions")).body).toEqual([]);
    expect((await request(app).get("/api/personal-operator/runs")).body).toEqual([]);
    const result = await request(app).post("/api/personal-operator/demo").send({});
    expect(result.status).toBe(201);
    const rows = (await request(app).get("/api/personal-operator/runs")).body;
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ id: result.body.id, status: "succeeded", adapterType: "local_demo", summary: expect.stringContaining("LOCAL_DEMO_OK") })]));
    expect((await request(appFor(db, "different-board")).get("/api/personal-operator/runs")).body).toEqual([]);
    const svc = personalOperatorService(db);
    await expect(svc.getOwnedRun("different-board", result.body.id)).rejects.toThrow("not found");
    await expect(svc.recordAction("fixture-board", result.body.id, { kind: "fixture", method: "paperclip_api", status: "queued", payload: {}, result: {} })).rejects.toThrow("immutable");
  }, 30_000);
});
