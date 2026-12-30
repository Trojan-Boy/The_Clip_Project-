import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import {
  personalOperatorActions,
  personalOperatorCompanyPermissions,
  personalOperatorProfiles,
  personalOperatorRuns,
  personalOperatorScreenshots,
  personalOperatorSessions,
} from "@paperclipai/db";
import {
  assertNoRawPersonalOperatorSecrets,
  type CreatePersonalOperatorRun,
  type CreatePersonalOperatorSession,
  type RecordPersonalOperatorAction,
  type RecordPersonalOperatorScreenshot,
  type UpdatePersonalOperatorProfile,
  type UpsertPersonalOperatorCompanyPermission,
} from "@paperclipai/shared";
import { forbidden, notFound } from "../errors.js";

export const PERSONAL_OPERATOR_ACTION_PRIORITY = [
  "paperclip_api",
  "browser_dom",
  "browser_accessibility",
  "screenshot_vision",
  "desktop_mouse_keyboard",
] as const;

const DEFAULT_DAEMON_BASE_URL = "http://127.0.0.1:3177";

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function redactPersonalOperatorSecrets(value: unknown): unknown {
  if (value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(redactPersonalOperatorSecrets);
  const record = value as Record<string, unknown>;
  if (record.type === "secret_ref") {
    return { type: "secret_ref", secretId: "[redacted]", version: record.version ?? "latest" };
  }
  return Object.fromEntries(
    Object.entries(record).map(([key, child]) => {
      if (/api[_\-.]?key|token|secret|password|authorization|cookie/i.test(key)) {
        return [key, "[redacted]"];
      }
      return [key, redactPersonalOperatorSecrets(child)];
    }),
  );
}

export function assertLoopbackDaemonUrl(rawUrl: string): URL {
  const url = new URL(rawUrl);
  const allowedHosts = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);
  if (!["http:", "https:"].includes(url.protocol) || !allowedHosts.has(url.hostname) || url.username || url.password) {
    throw forbidden("Personal operator daemon URLs must target a loopback host");
  }
  return url;
}

/** No model, browser, network, tools or company context: deterministic local fixture. */
export function executePersonalOperatorLocalDemo() {
  const fixture = "  Kaleidoscope   Local   DEMO  ";
  const normalized = fixture.trim().split(/\s+/).map((word) => word.toLowerCase()).join(" ");
  const succeeded = normalized === "kaleidoscope local demo";
  return {
    prompt: "Local diagnostic demo (fixed synthetic text fixture)",
    summary: succeeded
      ? "LOCAL_DEMO_OK: normalized synthetic text to 'kaleidoscope local demo'. No model, browser, desktop or external connection was used."
      : "LOCAL_DEMO_FAILED: local text fixture did not match the expected value.",
    status: succeeded ? "succeeded" as const : "failed" as const,
  };
}

/** Fixed local diagnostic, not a general model or tool execution route. */
export const LOCAL_OLLAMA_DEMO_MODEL = "qwen3-vl:2b";
const LOCAL_OLLAMA_TAGS_URL = "http://127.0.0.1:11434/api/tags";
const LOCAL_OLLAMA_CHAT_URL = "http://127.0.0.1:11434/api/chat";
const LOCAL_OLLAMA_EXPECTED = "LOCAL_MODEL_OK";

export async function inspectLocalOllamaDemo(fetcher = fetch): Promise<{ available: boolean; model: string; reason?: "service_unavailable" | "model_not_installed" }> {
  try {
    const response = await fetcher(LOCAL_OLLAMA_TAGS_URL, { redirect: "error", signal: AbortSignal.timeout(3_000) });
    if (!response.ok) return { available: false, model: LOCAL_OLLAMA_DEMO_MODEL, reason: "service_unavailable" };
    const body = await response.json() as { models?: Array<{ name?: unknown; model?: unknown; remote_model?: unknown; remote_host?: unknown }> };
    // No arbitrary model selection, pulls, aliases, cloud-tag variants, or remote models.
    const available = Array.isArray(body.models) && body.models.some((item) =>
      item && (item.name === LOCAL_OLLAMA_DEMO_MODEL || item.model === LOCAL_OLLAMA_DEMO_MODEL)
      && !item.remote_model && !item.remote_host,
    );
    return available
      ? { available: true, model: LOCAL_OLLAMA_DEMO_MODEL }
      : { available: false, model: LOCAL_OLLAMA_DEMO_MODEL, reason: "model_not_installed" };
  } catch {
    return { available: false, model: LOCAL_OLLAMA_DEMO_MODEL, reason: "service_unavailable" };
  }
}

export async function executeLocalOllamaDemo(fetcher = fetch) {
  const prompt = "Local Ollama diagnostic (fixed synthetic text only)";
  const unavailable = await inspectLocalOllamaDemo(fetcher);
  if (!unavailable.available) {
    return { prompt, status: "failed" as const, summary: "Local Ollama demo unavailable; no model was invoked.", error: unavailable.reason ?? "service_unavailable" };
  }
  try {
    const response = await fetcher(LOCAL_OLLAMA_CHAT_URL, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(60_000),
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: LOCAL_OLLAMA_DEMO_MODEL,
        messages: [{ role: "user", content: "This is a local text diagnostic. Reply with exactly LOCAL_MODEL_OK and nothing else." }],
        stream: false,
        think: false,
        keep_alive: 0,
        options: { temperature: 0, num_predict: 32, num_ctx: 1024 },
      }),
    });
    if (!response.ok) return { prompt, status: "failed" as const, summary: "Local model request failed; no fallback was used.", error: "model_request_failed" };
    const body = await response.json() as { model?: unknown; done?: unknown; message?: { content?: unknown; role?: unknown; tool_calls?: unknown } };
    if (body.model !== LOCAL_OLLAMA_DEMO_MODEL || body.done !== true || typeof body.message?.content !== "string" || (body.message.tool_calls != null && (!Array.isArray(body.message.tool_calls) || body.message.tool_calls.length > 0))) {
      return { prompt, status: "failed" as const, summary: "Local model returned an incomplete or unexpected response; no success was claimed.", error: "invalid_model_response" };
    }
    const content = body.message.content.trim().slice(0, 512);
    const passed = content === LOCAL_OLLAMA_EXPECTED;
    return {
      prompt,
      status: passed ? "succeeded" as const : "failed" as const,
      summary: "Local model response: " + (content || "[empty]") + (passed ? " — diagnostic passed." : " — expected diagnostic marker did not match."),
      error: passed ? null : "unexpected_model_text",
    };
  } catch {
    return { prompt, status: "failed" as const, summary: "Local model request failed or timed out; no paid or external fallback was used.", error: "model_request_unavailable" };
  }
}

export interface DaemonHealthSummary {
  ok: boolean;
  daemon: {
    auth: "bearer" | "disabled";
    desktopMouse: boolean;
    screenshotCapture: boolean;
  } | null;
  reason?: "unavailable" | "unrecognized";
}

export function summarizeDaemonHealth(body: unknown): DaemonHealthSummary {
  if (!body || typeof body !== "object") return { ok: false, daemon: null, reason: "unrecognized" };
  const value = body as Record<string, unknown>;
  const recognized = value.ok === true
    && typeof value.host === "string" && ["127.0.0.1", "localhost", "::1", "[::1]"].includes(value.host)
    && typeof value.port === "number" && Number.isInteger(value.port) && value.port >= 1 && value.port <= 65535
    && typeof value.platform === "string"
    && (value.desktopControl === "windows-user32" || value.desktopControl === "unsupported")
    && value.screenshotVision === "screenshot_png"
    && (value.auth === "bearer" || value.auth === "disabled");
  if (!recognized) return { ok: false, daemon: null, reason: "unrecognized" };
  return {
    ok: true,
    daemon: {
      auth: value.auth as "bearer" | "disabled",
      desktopMouse: value.platform === "win32" && value.desktopControl === "windows-user32",
      screenshotCapture: value.platform === "win32",
    },
  };
}

export async function checkPersonalOperatorDaemon(baseUrl: string, fetcher = fetch): Promise<DaemonHealthSummary> {
  const url = assertLoopbackDaemonUrl(baseUrl);
  url.pathname = "/health";
  url.search = "";
  url.hash = "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3_000);
  try {
    const response = await fetcher(url, { signal: controller.signal, redirect: "error" });
    if (!response.ok) return { ok: false, daemon: null, reason: "unavailable" };
    return summarizeDaemonHealth(await response.json());
  } catch {
    return { ok: false, daemon: null, reason: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

export function personalOperatorService(db: Db) {
  async function getProfileRow(userId: string) {
    return db
      .select()
      .from(personalOperatorProfiles)
      .where(eq(personalOperatorProfiles.userId, userId))
      .then((rows) => rows[0] ?? null);
  }

  async function getPermission(userId: string, companyId: string) {
    return db
      .select()
      .from(personalOperatorCompanyPermissions)
      .where(
        and(
          eq(personalOperatorCompanyPermissions.userId, userId),
          eq(personalOperatorCompanyPermissions.companyId, companyId),
        ),
      )
      .then((rows) => rows[0] ?? null);
  }

  async function getOwnedRun(userId: string, runId: string) {
    const row = await db.select().from(personalOperatorRuns)
      .where(and(eq(personalOperatorRuns.id, runId), eq(personalOperatorRuns.userId, userId)))
      .then((rows) => rows[0] ?? null);
    if (!row) throw notFound("Personal operator run not found");
    return row;
  }

  async function getOwnedActiveSession(userId: string, sessionId: string) {
    const row = await db.select().from(personalOperatorSessions)
      .where(and(eq(personalOperatorSessions.id, sessionId), eq(personalOperatorSessions.userId, userId)))
      .then((rows) => rows[0] ?? null);
    if (!row || row.status !== "active") throw notFound("Personal operator session not found");
    return row;
  }

  return {
    getOwnedRun,
    getProfile: async (userId: string) =>
      await getProfileRow(userId) ?? {
        id: null,
        userId,
        enabled: false,
        defaultAdapterType: "openrouter",
        defaultAdapterConfig: {},
        daemonEnabled: false,
        browserControlEnabled: false,
        desktopControlEnabled: false,
        screenshotVisionEnabled: true,
        createdAt: null,
        updatedAt: null,
      },

    updateProfile: async (userId: string, patch: UpdatePersonalOperatorProfile) => {
      if (patch.defaultAdapterConfig) {
        assertNoRawPersonalOperatorSecrets(patch.defaultAdapterConfig);
      }
      const current = await getProfileRow(userId);
      const now = new Date();
      const values = {
        enabled: patch.enabled ?? current?.enabled ?? false,
        defaultAdapterType: patch.defaultAdapterType ?? current?.defaultAdapterType ?? "openrouter",
        defaultAdapterConfig: patch.defaultAdapterConfig ?? current?.defaultAdapterConfig ?? {},
        daemonEnabled: patch.daemonEnabled ?? current?.daemonEnabled ?? false,
        browserControlEnabled: patch.browserControlEnabled ?? current?.browserControlEnabled ?? false,
        desktopControlEnabled: patch.desktopControlEnabled ?? current?.desktopControlEnabled ?? false,
        screenshotVisionEnabled: patch.screenshotVisionEnabled ?? current?.screenshotVisionEnabled ?? true,
        updatedAt: now,
      };
      const [row] = await db
        .insert(personalOperatorProfiles)
        .values({ userId, ...values, createdAt: now })
        .onConflictDoUpdate({
          target: [personalOperatorProfiles.userId],
          set: values,
        })
        .returning();
      return row;
    },

    listPermissions: (userId: string) =>
      db
        .select()
        .from(personalOperatorCompanyPermissions)
        .where(eq(personalOperatorCompanyPermissions.userId, userId)),

    upsertPermission: async (
      userId: string,
      companyId: string,
      patch: UpsertPersonalOperatorCompanyPermission,
    ) => {
      const current = await getPermission(userId, companyId);
      const now = new Date();
      const values = {
        readEnabled: patch.readEnabled ?? current?.readEnabled ?? false,
        writeEnabled: patch.writeEnabled ?? current?.writeEnabled ?? false,
        browserControlEnabled: patch.browserControlEnabled ?? current?.browserControlEnabled ?? false,
        desktopControlEnabled: patch.desktopControlEnabled ?? current?.desktopControlEnabled ?? false,
        approvalRequired: patch.approvalRequired ?? current?.approvalRequired ?? true,
        updatedAt: now,
      };
      const [row] = await db
        .insert(personalOperatorCompanyPermissions)
        .values({ userId, companyId, ...values, createdAt: now })
        .onConflictDoUpdate({
          target: [personalOperatorCompanyPermissions.userId, personalOperatorCompanyPermissions.companyId],
          set: values,
        })
        .returning();
      return row;
    },

    assertCompanyAllowed: async (
      userId: string,
      companyId: string,
      mode: "read" | "write" | "browser" | "desktop",
    ) => {
      const profile = await getProfileRow(userId);
      if (!profile?.enabled) throw forbidden("Personal AI Operator is disabled");
      const permission = await getPermission(userId, companyId);
      if (!permission?.readEnabled) throw forbidden("Personal AI is not allowed for this company");
      if (mode === "write" && !permission.writeEnabled) throw forbidden("Personal AI write access is not allowed");
      if (mode === "browser" && (!profile.browserControlEnabled || !permission.browserControlEnabled)) {
        throw forbidden("Personal AI browser control is not allowed");
      }
      if (mode === "desktop" && (!profile.desktopControlEnabled || !permission.desktopControlEnabled)) {
        throw forbidden("Personal AI desktop control is not allowed");
      }
      return permission;
    },

    createSession: async (userId: string, input: CreatePersonalOperatorSession) => {
      const daemonBaseUrl = input.daemonBaseUrl ?? DEFAULT_DAEMON_BASE_URL;
      assertLoopbackDaemonUrl(daemonBaseUrl);
      const [row] = await db
        .insert(personalOperatorSessions)
        .values({ userId, daemonBaseUrl })
        .returning();
      return row;
    },

    createDaemonToken: async (userId: string, sessionId: string, ttlSeconds = 300) => {
      const token = `pco_${crypto.randomBytes(32).toString("base64url")}`;
      const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
      const [row] = await db
        .update(personalOperatorSessions)
        .set({
          daemonTokenHash: hashToken(token),
          daemonTokenExpiresAt: expiresAt,
          updatedAt: new Date(),
        })
        .where(and(eq(personalOperatorSessions.id, sessionId), eq(personalOperatorSessions.userId, userId)))
        .returning();
      return row ? { token, expiresAt } : null;
    },

    verifyDaemonToken: async (sessionId: string, token: string) => {
      const row = await db
        .select()
        .from(personalOperatorSessions)
        .where(eq(personalOperatorSessions.id, sessionId))
        .then((rows) => rows[0] ?? null);
      if (!row?.daemonTokenHash || !row.daemonTokenExpiresAt) return false;
      if (row.daemonTokenExpiresAt.getTime() < Date.now()) return false;
      return row.daemonTokenHash === hashToken(token);
    },

    listRuns: (userId: string) =>
      db
        .select()
        .from(personalOperatorRuns)
        .where(eq(personalOperatorRuns.userId, userId))
        .orderBy(desc(personalOperatorRuns.createdAt))
        .limit(50),

    createLocalDemoRun: async (userId: string) => {
      const startedAt = new Date();
      const demo = executePersonalOperatorLocalDemo();
      const finishedAt = new Date();
      const [row] = await db.insert(personalOperatorRuns).values({
        userId,
        sessionId: null,
        companyId: null,
        status: demo.status,
        adapterType: "local_demo",
        adapterConfig: {},
        prompt: demo.prompt,
        summary: demo.summary,
        startedAt,
        finishedAt,
        updatedAt: finishedAt,
      }).returning();
      return row;
    },

    createLocalOllamaDemoRun: async (userId: string) => {
      const startedAt = new Date();
      const demo = await executeLocalOllamaDemo();
      const finishedAt = new Date();
      const [row] = await db.insert(personalOperatorRuns).values({
        userId,
        sessionId: null,
        companyId: null,
        status: demo.status,
        adapterType: "local_ollama_demo",
        adapterConfig: { model: LOCAL_OLLAMA_DEMO_MODEL },
        prompt: demo.prompt,
        summary: demo.summary,
        error: demo.error,
        startedAt,
        finishedAt,
        updatedAt: finishedAt,
      }).returning();
      return row;
    },

    createRun: async (userId: string, input: CreatePersonalOperatorRun) => {
      if (input.adapterConfig) assertNoRawPersonalOperatorSecrets(input.adapterConfig);
      if (input.sessionId) await getOwnedActiveSession(userId, input.sessionId);
      const profile = await getProfileRow(userId);
      if (!profile?.enabled) throw forbidden("Personal AI Operator is disabled");
      if (input.companyId) {
        await (personalOperatorService(db)).assertCompanyAllowed(userId, input.companyId, "read");
      }
      const [row] = await db
        .insert(personalOperatorRuns)
        .values({
          userId,
          sessionId: input.sessionId ?? null,
          companyId: input.companyId ?? null,
          prompt: input.prompt,
          adapterType: input.adapterType ?? profile.defaultAdapterType,
          adapterConfig: input.adapterConfig ?? profile.defaultAdapterConfig,
        })
        .returning();
      return row;
    },

    recordAction: async (userId: string, runId: string, input: RecordPersonalOperatorAction) => {
      const run = await getOwnedRun(userId, runId);
      if (run.adapterType === "local_demo" || run.adapterType === "local_ollama_demo") throw forbidden("Local diagnostic demo records are immutable");
      if (run.companyId !== (input.companyId ?? null)) throw forbidden("Action company must match the run company");
      const profile = await getProfileRow(userId);
      if (!profile?.enabled) throw forbidden("Personal AI Operator is disabled");
      if (input.payload) assertNoRawPersonalOperatorSecrets(input.payload);
      if (input.result) assertNoRawPersonalOperatorSecrets(input.result);
      if (input.companyId) {
        const mode = input.method === "desktop_mouse_keyboard"
          ? "desktop"
          : input.method === "browser_dom" || input.method === "browser_accessibility"
            ? "browser"
            : input.status === "succeeded"
              ? "write"
              : "read";
        await (personalOperatorService(db)).assertCompanyAllowed(userId, input.companyId, mode);
      }
      const [row] = await db
        .insert(personalOperatorActions)
        .values({
          runId,
          userId,
          companyId: input.companyId ?? null,
          kind: input.kind,
          method: input.method,
          target: input.target ?? null,
          payload: redactPersonalOperatorSecrets(input.payload ?? {}) as Record<string, unknown>,
          result: redactPersonalOperatorSecrets(input.result ?? {}) as Record<string, unknown>,
          status: input.status,
          requiresApproval: input.requiresApproval ?? true,
          approvalId: input.approvalId ?? null,
          error: input.error ?? null,
        })
        .returning();
      return row;
    },

    recordScreenshot: async (userId: string, runId: string, input: RecordPersonalOperatorScreenshot) => {
      const run = await getOwnedRun(userId, runId);
      if (run.adapterType === "local_demo" || run.adapterType === "local_ollama_demo") throw forbidden("Local diagnostic demo records are immutable");
      const profile = await getProfileRow(userId);
      if (!profile?.enabled || !profile.screenshotVisionEnabled) throw forbidden("Screenshot vision is not allowed");
      if (run.companyId) await personalOperatorService(db).assertCompanyAllowed(userId, run.companyId, "read");
      if (input.actionId) {
        const action = await db.select().from(personalOperatorActions)
          .where(and(eq(personalOperatorActions.id, input.actionId), eq(personalOperatorActions.runId, runId), eq(personalOperatorActions.userId, userId)))
          .then((rows) => rows[0] ?? null);
        if (!action) throw notFound("Personal operator action not found");
      }
      const [row] = await db
        .insert(personalOperatorScreenshots)
        .values({
          runId,
          actionId: input.actionId ?? null,
          userId,
          storageProvider: input.storageProvider,
          objectKey: input.objectKey ? "[redacted]" : null,
          sha256: input.sha256 ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          redactionState: input.redactionState,
        })
        .returning();
      return row;
    },
  };
}
