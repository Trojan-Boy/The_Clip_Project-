import { formatAssignedIssueContext, agentReportedBlock } from "@paperclipai/adapter-utils";
import { writeFile, unlink } from "node:fs/promises";
import { readConfiguredAgentInstructions } from "@paperclipai/adapter-utils/agent-instructions";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseMcpToolPolicy, compileAntigravityMcpSettings } from "@paperclipai/adapter-utils";
import { discoverAntigravityMcpTools } from "@paperclipai/adapter-utils/server-utils";
import type { AdapterExecutionContext, AdapterExecutionResult } from "@paperclipai/adapter-utils";
import { isAntigravityCli, antigravityArgs, parseAntigravityResult } from "./antigravity.js";
import {
  asNumber,
  asString,
  asStringArray,
  buildInvocationEnvForLogs,
  buildPaperclipEnv,
  ensureAbsoluteDirectory,
  ensureCommandResolvable,
  ensurePathInEnv,
  joinPromptSections,
  parseObject,
  renderTemplate,
  resolveCommandForLogs,
  runChildProcess,
} from "@paperclipai/adapter-utils/server-utils";

function readContextString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function parseBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
    if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  }
  return fallback;
}

export async function execute(ctx: AdapterExecutionContext): Promise<AdapterExecutionResult> {
  const { runId, agent, runtime, config, context, onLog, onMeta, onSpawn, authToken } = ctx;
  const command = asString(config.command, "").trim();
  if (!command) {
    return {
      exitCode: 1,
      signal: null,
      timedOut: false,
      errorMessage: "coding_cli_local requires adapterConfig.command",
      errorCode: "coding_cli_command_missing",
    };
  }

  const agy = isAntigravityCli(command);
  const workspaceContext = parseObject(context.paperclipWorkspace);
  const workspaceCwd = asString(workspaceContext.cwd, "");
  const workspaceSource = asString(workspaceContext.source, "");
  const configuredCwd = asString(config.cwd, "");
  const lockedWorkspace = agy && parseBoolean(config.lockWorkingDirectory, false);
  if (lockedWorkspace && !configuredCwd.trim()) {
    return { exitCode: 1, signal: null, timedOut: false, errorCode: "antigravity_locked_cwd_missing", errorMessage: "A locked Antigravity working directory must be configured." };
  }
  const useConfiguredInsteadOfAgentHome = workspaceSource === "agent_home" && configuredCwd.length > 0;
  const effectiveWorkspaceCwd = lockedWorkspace ? configuredCwd : (useConfiguredInsteadOfAgentHome ? "" : workspaceCwd);
  const cwd = effectiveWorkspaceCwd || configuredCwd || process.cwd();
  await ensureAbsoluteDirectory(cwd, { createIfMissing: !lockedWorkspace });

  const envConfig = parseObject(config.env);
  const hasExplicitApiKey =
    typeof envConfig.PAPERCLIP_API_KEY === "string" && envConfig.PAPERCLIP_API_KEY.trim().length > 0;
  const env: Record<string, string> = { ...buildPaperclipEnv(agent), PAPERCLIP_RUN_ID: runId };

  const wakeTaskId = readContextString(context.taskId) ?? readContextString(context.issueId);
  const wakeReason = readContextString(context.wakeReason);
  const wakeCommentId = readContextString(context.wakeCommentId) ?? readContextString(context.commentId);
  const approvalId = readContextString(context.approvalId);
  const approvalStatus = readContextString(context.approvalStatus);
  const linkedIssueIds = Array.isArray(context.issueIds)
    ? context.issueIds.filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    : [];
  const agentHome = readContextString(workspaceContext.agentHome);

  if (wakeTaskId) env.PAPERCLIP_TASK_ID = wakeTaskId;
  if (wakeReason) env.PAPERCLIP_WAKE_REASON = wakeReason;
  if (wakeCommentId) env.PAPERCLIP_WAKE_COMMENT_ID = wakeCommentId;
  if (approvalId) env.PAPERCLIP_APPROVAL_ID = approvalId;
  if (approvalStatus) env.PAPERCLIP_APPROVAL_STATUS = approvalStatus;
  if (linkedIssueIds.length > 0) env.PAPERCLIP_LINKED_ISSUE_IDS = linkedIssueIds.join(",");
  if (effectiveWorkspaceCwd) env.PAPERCLIP_WORKSPACE_CWD = effectiveWorkspaceCwd;
  if (workspaceSource) env.PAPERCLIP_WORKSPACE_SOURCE = workspaceSource;
  if (agentHome) env.AGENT_HOME = agentHome;

  for (const [key, value] of Object.entries(envConfig)) {
    if (typeof value === "string") env[key] = value;
  }
  if (lockedWorkspace) { env.PAPERCLIP_WORKSPACE_CWD = cwd; env.PAPERCLIP_WORKSPACE_SOURCE = "configured_locked"; }
  if (!hasExplicitApiKey && authToken) env.PAPERCLIP_API_KEY = authToken;
  // Antigravity uses its own official CLI sign-in; do not inherit cloud adapter keys.
  if (agy) for (const key of ["OPENROUTER_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"]) env[key] = "";

  const runtimeEnv = ensurePathInEnv({ ...process.env, ...env });
  await ensureCommandResolvable(command, cwd, runtimeEnv);
  const resolvedCommand = await resolveCommandForLogs(command, cwd, runtimeEnv);
  const loggedEnv = buildInvocationEnvForLogs(env, {
    runtimeEnv,
    includeRuntimeKeys: ["HOME"],
    resolvedCommand,
  });

  const promptTemplate = asString(
    config.promptTemplate,
    "You are agent {{agent.id}} ({{agent.name}}). Continue your Paperclip work.",
  );
  const bootstrapPromptTemplate = asString(config.bootstrapPromptTemplate, "");
  const templateData = {
    agentId: agent.id,
    companyId: agent.companyId,
    runId,
    company: { id: agent.companyId },
    agent,
    run: { id: runId, source: "on_demand" },
    context,
  };
  const renderedPrompt = renderTemplate(promptTemplate, templateData);
  const sessionHandoffNote = asString(context.paperclipSessionHandoffMarkdown, "").trim();
  const renderedBootstrapPrompt =
    !runtime.sessionId && bootstrapPromptTemplate.trim().length > 0
      ? renderTemplate(bootstrapPromptTemplate, templateData).trim()
      : "";
  const workspaceGuidance = lockedWorkspace ? `Work only inside ${cwd} and its descendants. Do not read, write, or execute tasks outside this workspace. Do not bypass sandbox or request broader permissions. Stop and ask the board if the work needs an external target.` : "";
  let agentInstructions: string;
  try {
    agentInstructions = await readConfiguredAgentInstructions(config);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await onLog("stderr", `[paperclip:coding_cli_local] Could not load saved agent instructions: ${reason}\n`);
    return { exitCode: 1, signal: null, timedOut: false, errorCode: "instructions_read_failed", errorMessage: "Could not load saved agent instructions. Check the Instructions tab and save a readable entry file before retrying." };
  }
  const assignedIssueId = readContextString(context.issueId);
  const assignedIssue = assignedIssueId ? formatAssignedIssueContext(context.paperclipAssignedIssue, agent.companyId, agent.id, assignedIssueId) : null;
  if (agy && assignedIssueId && !assignedIssue) return { exitCode: 1, signal: null, timedOut: false, errorCode: "assigned_issue_context_missing", errorMessage: "Verified assigned issue details unavailable; no CLI run started." };
  const prompt = joinPromptSections([workspaceGuidance, agentInstructions, renderedBootstrapPrompt, sessionHandoffNote, renderedPrompt, assignedIssue ?? ""]);

  if (agy && prompt.length > 20000) {
    return { exitCode: 1, signal: null, timedOut: false, errorCode: "antigravity_prompt_too_long", errorMessage: "Prompt is too long for reliable Windows CLI invocation. Shorten or split the task." };
  }
  const args = agy ? antigravityArgs(asString(config.model, "")) : asStringArray(config.args);
  let settingsPath: string | undefined;
  if (agy && config.mcpToolPolicy !== undefined && config.mcpToolPolicy !== null) {
    try {
      const policy = parseMcpToolPolicy(config.mcpToolPolicy);
      const catalog = await discoverAntigravityMcpTools();
      const settings = compileAntigravityMcpSettings(policy, catalog);
      settingsPath = path.join(tmpdir(), `clip-mcp-policy-${randomUUID()}.json`);
      await writeFile(settingsPath, JSON.stringify(settings), { flag: "wx", mode: 0o600 });
      args.push("--settings", settingsPath);
    } catch {
      return { exitCode: 1, signal: null, timedOut: false, errorCode: "invalid_mcp_policy", errorMessage: "MCP policy could not be applied; run stopped before launching the CLI." };
    }
  }
  const promptArg = agy ? "-p" : asString(config.promptArg, "").trim();
  const passPromptViaStdin = parseBoolean(config.passPromptViaStdin, promptArg.length === 0);
  if (promptArg) {
    args.push(promptArg, prompt);
  }

  const timeoutSec = agy ? 330 : asNumber(config.timeoutSec, 0);
  const graceSec = asNumber(config.graceSec, 20);

  let proc: Awaited<ReturnType<typeof runChildProcess>>;
  try {
  if (onMeta) {
    await onMeta({
      adapterType: "coding_cli_local",
      command: resolvedCommand,
      cwd,
      commandArgs: args,
      commandNotes: promptArg
        ? [`Passing prompt via argument: ${promptArg}`]
        : ["Passing prompt via stdin"],
      env: loggedEnv,
      prompt,
      promptMetrics: {
        promptChars: prompt.length,
        bootstrapPromptChars: renderedBootstrapPrompt.length,
        sessionHandoffChars: sessionHandoffNote.length,
        heartbeatPromptChars: renderedPrompt.length,
      },
      context,
    });
  }

  proc = await runChildProcess(runId, command, args, {
    cwd,
    env,
    stdin: passPromptViaStdin && !promptArg ? prompt : undefined,
    timeoutSec,
    graceSec,
    onSpawn,
    onLog,
  });
  } finally {
    if (settingsPath) await unlink(settingsPath).catch(() => {});
  }

  if (proc.timedOut) {
    return {
      exitCode: proc.exitCode,
      signal: proc.signal,
      timedOut: true,
      errorMessage: `Timed out after ${timeoutSec}s`,
      errorCode: "timeout",
    };
  }

  if ((proc.exitCode ?? 0) !== 0) {
    return {
      exitCode: proc.exitCode,
      signal: proc.signal,
      timedOut: false,
      errorMessage: `coding_cli_local exited with code ${proc.exitCode ?? -1}`,
      resultJson: { stdout: proc.stdout, stderr: proc.stderr },
    };
  }

  if (agy) {
    const result = parseAntigravityResult(proc.stdout, proc.stderr);
    if (!result.ok) return { exitCode: 1, signal: proc.signal, timedOut: false, errorCode: "antigravity_incomplete", errorMessage: result.reason };
    if (agentReportedBlock(result.response)) return { exitCode: 1, signal: proc.signal, timedOut: false, errorCode: "agent_reported_blocked", errorMessage: "Agent reported a task blocker. Review its response.", summary: result.response.slice(0, 2000) };
    return { exitCode: 0, signal: proc.signal, timedOut: false, summary: result.response.slice(0, 2000) };
  }
  return {
    exitCode: proc.exitCode,
    signal: proc.signal,
    timedOut: false,
    resultJson: { stdout: proc.stdout, stderr: proc.stderr },
    summary: proc.stdout.trim().slice(0, 2000) || null,
  };
}
