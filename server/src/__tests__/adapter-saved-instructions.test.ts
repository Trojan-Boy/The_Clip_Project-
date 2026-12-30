import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdapterExecutionContext } from "@paperclipai/adapter-utils";
import { execute as executeOllama } from "../../../packages/adapters/ollama/src/server/index.js";
import { execute as executeCodingCli } from "../../../packages/adapters/coding-cli-local/src/server/execute.js";

const spies = vi.hoisted(() => ({
  runAgenticLoop: vi.fn(),
  runChildProcess: vi.fn(),
}));

vi.mock("@paperclipai/adapter-utils/server", () => ({
  buildEnrichedContext: vi.fn(async () => "Synthetic company context."),
  runAgenticLoop: spies.runAgenticLoop,
}));

vi.mock("@paperclipai/adapter-utils/server-utils", async (importOriginal) => {
  const original = await importOriginal<typeof import("@paperclipai/adapter-utils/server-utils")>();
  return {
    ...original,
    ensureCommandResolvable: vi.fn(async () => undefined),
    resolveCommandForLogs: vi.fn(async (command: string) => command),
    runChildProcess: spies.runChildProcess,
  };
});

describe("agent-specific instructions reach the execution prompt", () => {
  let root: string;
  let configured: Record<string, unknown>;
  const marker = "SYNTHETIC_AGENT_SPECIFIC_INSTRUCTION";

  function context(adapterType: string, config: Record<string, unknown>): AdapterExecutionContext {
    return {
      runId: "synthetic-run",
      agent: { id: "synthetic-agent", companyId: "synthetic-company", name: "Synthetic agent", adapterType, adapterConfig: config },
      runtime: { sessionId: null, sessionParams: null, sessionDisplayId: null, taskKey: null },
      config,
      context: { cwd: root },
      onLog: vi.fn(async () => undefined),
    };
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    root = await fs.mkdtemp(path.join(os.tmpdir(), "clip-instructions-adapter-"));
    const entry = path.join(root, "AGENTS.md");
    await fs.writeFile(entry, marker, "utf8");
    configured = { cwd: root, instructionsBundleMode: "managed", instructionsRootPath: root, instructionsEntryFile: "AGENTS.md", instructionsFilePath: entry };
    spies.runAgenticLoop.mockResolvedValue({ content: "synthetic result", totalUsage: { inputTokens: 5, outputTokens: 2 }, model: "mock-model", iterations: 1, raw: {} });
    spies.runChildProcess.mockResolvedValue({ exitCode: 0, signal: null, timedOut: false, stdout: JSON.stringify({ status: "SUCCESS", response: "synthetic result" }), stderr: "", pid: null, startedAt: null });
  });

  afterEach(async () => {
    const base = await fs.realpath(os.tmpdir());
    const actual = await fs.realpath(root);
    const relative = path.relative(base, actual);
    if (relative.startsWith("clip-instructions-adapter-") && !relative.includes(path.sep)) {
      await fs.rm(actual, { recursive: true, force: true });
    }
  });

  it("adds the saved entry to Ollama's actual system prompt", async () => {
    const result = await executeOllama(context("ollama", { ...configured, model: "qwen3-vl:2b" }));
    expect(result.exitCode).toBe(0);
    expect(spies.runAgenticLoop.mock.calls[0]?.[0].messages).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: "system", content: expect.stringContaining(marker) }),
    ]));
  });

  it("adds saved instructions to Antigravity CLI invocation without losing the existing scope guard", async () => {
    const result = await executeCodingCli(context("coding_cli_local", { ...configured, command: "agy", lockWorkingDirectory: true }));
    expect(result.exitCode).toBe(0);
    const args = spies.runChildProcess.mock.calls[0]?.[2] as string[];
    expect(args).toContain("--sandbox");
    expect(args).not.toContain("--dangerously-skip-permissions");
    const prompt = args[args.indexOf("-p") + 1];
    expect(prompt).toContain(marker);
    expect(prompt).toContain("Do not bypass sandbox");
  });

  it("injects the verified assigned issue into the Antigravity prompt without requesting network access", async () => {
    const ctx = context("coding_cli_local", { ...configured, command: "agy", lockWorkingDirectory: true });
    ctx.context = {...ctx.context, issueId:"test-issue", paperclipAssignedIssue:{id:"test-issue", companyId:ctx.agent.companyId, assigneeAgentId:ctx.agent.id, identifier:"DEMO-1", title:"Synthetic issue", description:"SYNTHETIC_TASK_MARKER", status:"todo", priority:"low"}};
    const result=await executeCodingCli(ctx);
    expect(result.exitCode).toBe(0);
    const args=spies.runChildProcess.mock.calls[0]?.[2] as string[];
    expect(args[args.indexOf("-p")+1]).toContain("SYNTHETIC_TASK_MARKER");
    expect(args[args.indexOf("-p")+1]).toContain("do not fetch it again through your CLI sandbox");
  });
  it("rejects an unverified cross-company or other-assignee issue before CLI spawn", async () => {
    const ctx=context("coding_cli_local",{...configured,command:"agy"});
    ctx.context={issueId:"test-issue",paperclipAssignedIssue:{id:"test-issue",companyId:"other-company",assigneeAgentId:ctx.agent.id,title:"Other issue",status:"todo"}};
    expect(await executeCodingCli(ctx)).toMatchObject({exitCode:1,errorCode:"assigned_issue_context_missing"});
    expect(spies.runChildProcess).not.toHaveBeenCalled();
  });
  it("marks explicit reported blocked results as unsuccessful rather than CLI success", async () => {
    const ctx=context("coding_cli_local",{...configured,command:"agy"});
    spies.runChildProcess.mockResolvedValueOnce({exitCode:0,signal:null,timedOut:false,stdout:JSON.stringify({status:"SUCCESS",response:"## Status: Blocked - missing access"}),stderr:""});
    expect(await executeCodingCli(ctx)).toMatchObject({exitCode:1,errorCode:"agent_reported_blocked"});
  });
  it("does not invoke any model if the configured instructions cannot be read", async () => {
    const broken = { ...configured, instructionsFilePath: path.join(root, "missing.md") };
    expect(await executeOllama(context("ollama", broken))).toMatchObject({ exitCode: 1, errorCode: "instructions_read_failed" });
    expect(await executeCodingCli(context("coding_cli_local", { ...broken, command: "agy", lockWorkingDirectory: true }))).toMatchObject({ exitCode: 1, errorCode: "instructions_read_failed" });
    expect(spies.runAgenticLoop).not.toHaveBeenCalled();
    expect(spies.runChildProcess).not.toHaveBeenCalled();
  });
});