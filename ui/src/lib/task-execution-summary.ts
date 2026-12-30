import type { RunForIssue } from "../api/activity";
import type { ActiveRunForIssue, LiveRunForIssue } from "../api/heartbeats";

type RunSnapshot = {
  id: string;
  agentId: string;
  agentName?: string;
  status: string;
  createdAt: string | Date;
  startedAt: string | Date | null;
  finishedAt: string | Date | null;
};

type SummaryInput = {
  issueStatus: string;
  historicalRuns?: readonly RunForIssue[];
  liveRuns?: readonly LiveRunForIssue[];
  activeRun?: ActiveRunForIssue | null;
  approvals?: readonly { status: string }[];
  children?: readonly { status: string }[];
  runDataError?: boolean;
};

const active = (status: string) => status === "queued" || status === "running";
const terminal = (status: string) => ["succeeded", "failed", "cancelled", "timed_out"].includes(status);

/** A read-only presentation of observed facts. Never infer task completion from a run. */
export function deriveTaskExecutionSummary(input: SummaryInput) {
  const runs = new Map<string, RunSnapshot>();
  function put(snapshot: RunSnapshot) {
    const previous = runs.get(snapshot.id);
    // Completed history can arrive before the live poll catches up.
    if (previous && terminal(previous.status) && active(snapshot.status)) return;
    runs.set(snapshot.id, { ...previous, ...snapshot });
  }
  for (const run of input.historicalRuns ?? []) {
    put({ ...run, id: run.runId });
  }
  for (const run of input.liveRuns ?? []) put(run);
  if (input.activeRun) put(input.activeRun);
  const latest = [...runs.values()].sort((a, b) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0] ?? null;
  const activeCount = [...runs.values()].filter((run) => active(run.status)).length;
  const complete = !input.runDataError && input.historicalRuns !== undefined
    && input.liveRuns !== undefined && input.activeRun !== undefined;
  const pendingApprovals = input.approvals === undefined
    ? null
    : input.approvals.filter((approval) => approval.status === "pending" || approval.status === "revision_requested").length;
  const completedChildren = input.children === undefined
    ? null
    : input.children.filter((child) => child.status === "done").length;

  let message = input.runDataError ? "Run status unavailable." : "Checking run status...";
  if (!latest && complete) message = "No run recorded yet.";
  if (latest) {
    switch (latest.status) {
      case "queued": message = "Latest run is queued; execution has not started."; break;
      case "running": message = "Latest run is running; task completion is not yet confirmed."; break;
      case "succeeded":
        message = input.issueStatus === "done"
          ? "Latest run succeeded; issue is marked done."
          : input.issueStatus === "in_review"
            ? "Latest run succeeded; issue is awaiting review."
            : "Latest run succeeded; issue has not been marked done.";
        break;
      case "failed": message = "Latest run failed; inspect the run for the error."; break;
      case "cancelled": message = "Latest run was cancelled."; break;
      case "timed_out": message = "Latest run timed out."; break;
      default: message = "Latest run status: " + latest.status + "."; break;
    }
  }
  return {
    latest,
    activeCount,
    complete,
    message,
    pendingApprovals,
    completedChildren,
    totalChildren: input.children?.length ?? null,
  };
}
