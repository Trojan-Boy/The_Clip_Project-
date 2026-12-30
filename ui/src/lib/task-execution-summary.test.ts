import { describe, expect, it } from "vitest";
import type { RunForIssue } from "../api/activity";
import type { LiveRunForIssue } from "../api/heartbeats";
import { deriveTaskExecutionSummary } from "./task-execution-summary";

function history(status: string, runId = "r1", createdAt = "2026-12-30T00:00:00Z"): RunForIssue {
  return { runId, status, agentId: "a1", createdAt, startedAt: null, finishedAt: null, invocationSource: "assignment", usageJson: null, resultJson: null };
}
function live(status: string, id = "r1", createdAt = "2026-12-30T00:00:00Z"): LiveRunForIssue {
  return { id, status, agentId: "a1", agentName: "CEO", adapterType: "coding_cli_local", createdAt, startedAt: null, finishedAt: null, invocationSource: "assignment", triggerDetail: null };
}
const base = { issueStatus: "todo", historicalRuns: [], liveRuns: [], activeRun: null };

describe("task execution summary", () => {
  it("describes no recorded run only after all run queries resolve", () => {
    expect(deriveTaskExecutionSummary(base).message).toBe("No run recorded yet.");
    expect(deriveTaskExecutionSummary({ issueStatus: "todo" }).message).toBe("Checking run status...");
    expect(deriveTaskExecutionSummary({ ...base, runDataError: true }).message).toBe("Run status unavailable.");
  });

  it("distinguishes queued and running and deduplicates live/history snapshots", () => {
    const queued = deriveTaskExecutionSummary({ ...base, historicalRuns: [history("queued")], liveRuns: [live("queued")] });
    expect(queued.activeCount).toBe(1);
    expect(queued.message).toContain("queued");
    const running = deriveTaskExecutionSummary({ ...base, historicalRuns: [history("queued")], liveRuns: [live("running")] });
    expect(running.activeCount).toBe(1);
    expect(running.latest?.status).toBe("running");
    expect(running.message).toContain("not yet confirmed");
  });

  it("never treats a successful run as a completed task", () => {
    for (const [issueStatus, fragment] of [["todo", "not been marked done"], ["in_review", "awaiting review"], ["done", "issue is marked done"], ["blocked", "not been marked done"]]) {
      const result = deriveTaskExecutionSummary({ ...base, issueStatus, historicalRuns: [history("succeeded")] });
      expect(result.message).toContain(fragment);
    }
  });

  it("reports failed, cancelled, and timed-out runs distinctly", () => {
    for (const [status, fragment] of [["failed", "failed"], ["cancelled", "cancelled"], ["timed_out", "timed out"]]) {
      expect(deriveTaskExecutionSummary({ ...base, historicalRuns: [history(status)] }).message).toContain(fragment);
    }
  });

  it("prefers terminal history over stale active snapshots for the same run", () => {
    const result = deriveTaskExecutionSummary({ ...base, historicalRuns: [history("succeeded")], liveRuns: [live("running")] });
    expect(result.activeCount).toBe(0);
    expect(result.latest?.status).toBe("succeeded");
  });

  it("selects newest execution by creation time and preserves other active run counts", () => {
    const result = deriveTaskExecutionSummary({
      ...base,
      historicalRuns: [history("succeeded", "r2", "2026-12-30T01:00:00Z")],
      liveRuns: [live("running", "r1")],
    });
    expect(result.latest?.id).toBe("r2");
    expect(result.activeCount).toBe(1);
  });

  it("counts pending/revision approvals and completed children only from supplied data", () => {
    const result = deriveTaskExecutionSummary({
      ...base,
      approvals: [{ status: "pending" }, { status: "revision_requested" }, { status: "approved" }],
      children: [{ status: "done" }, { status: "todo" }, { status: "cancelled" }],
    });
    expect(result.pendingApprovals).toBe(2);
    expect(result.completedChildren).toBe(1);
    expect(result.totalChildren).toBe(3);
    expect(deriveTaskExecutionSummary(base).pendingApprovals).toBeNull();
    expect(deriveTaskExecutionSummary(base).totalChildren).toBeNull();
  });
});