import { Link } from "@/lib/router";
import { deriveTaskExecutionSummary } from "../lib/task-execution-summary";
import { formatDateTime } from "../lib/utils";
import { StatusBadge } from "./StatusBadge";

type Props = Parameters<typeof deriveTaskExecutionSummary>[0] & {
  agentNames: Map<string, { name: string }>;
};

export function TaskExecutionSummary({ agentNames, ...input }: Props) {
  const summary = deriveTaskExecutionSummary(input);
  const latest = summary.latest;
  return (
    <section aria-label="Task execution summary" className="space-y-2 rounded-lg border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Task execution summary</h2>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">Issue <StatusBadge status={input.issueStatus} /></span>
        <span className="flex items-center gap-1.5">
          Latest run {latest ? <StatusBadge status={latest.status} /> : summary.complete ? "None" : "Unknown"}
        </span>
        <span>Active runs: {summary.complete ? summary.activeCount : summary.activeCount > 0 ? `at least ${summary.activeCount}` : "Unknown"}</span>
      </div>
      <p className="text-sm">{summary.message}</p>
      {latest && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{latest.agentName ?? agentNames.get(latest.agentId)?.name ?? latest.agentId.slice(0, 8)}</span>
          <span>{formatDateTime(latest.finishedAt ?? latest.startedAt ?? latest.createdAt)}</span>
          <Link className="font-medium text-primary hover:underline" to={`/agents/${latest.agentId}/runs/${latest.id}`}>Open run</Link>
        </div>
      )}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span>Approvals awaiting action: {summary.pendingApprovals ?? "Unknown"}</span>
        <span>Sub-issues completed: {summary.totalChildren === null ? "Unknown" : `${summary.completedChildren}/${summary.totalChildren}`}</span>
      </div>
      {!summary.complete && latest && <p className="text-xs text-muted-foreground">Run data may be incomplete.</p>}
    </section>
  );
}
