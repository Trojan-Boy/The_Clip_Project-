import type { AdapterConfigFieldsProps } from "../types";
import { DraftInput, Field, help } from "../../components/agent-config-primitives";

const inputClass =
  "w-full rounded-md border border-border px-2.5 py-1.5 bg-transparent outline-none text-sm font-mono placeholder:text-muted-foreground/40";

function formatArgList(value: unknown): string {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .join(", ");
  }
  return typeof value === "string" ? value : "";
}

function parseCommaArgs(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function CodingCliLocalConfigFields({
  isCreate,
  values,
  set,
  config,
  eff,
  mark,
}: AdapterConfigFieldsProps) {
  return (
    <>
      <div className="rounded-md border border-border p-3 text-xs space-y-1">
        <strong>Antigravity (existing CLI login)</strong>
        <p>Install the official agy CLI, sign in interactively, then test the environment. Clip never copies your account token. The preset uses a sandbox, bounded one-shot run and default permissions. Codex and Claude Code have separate adapters.</p>
        <button type="button" className="rounded border border-border px-2 py-1" onClick={() => {
          if (isCreate) set?.({ command: "agy", args: "", timeoutSec: 330 });
          else { mark("adapterConfig", "command", "agy"); mark("adapterConfig", "args", []); mark("adapterConfig", "timeoutSec", 330); }
        }}>Use Antigravity preset</button>
      </div>
      <Field label="Command" hint="Local coding CLI executable (e.g. codex, cursor-agent, custom binary).">
        <DraftInput
          value={
            isCreate
              ? values!.command
              : eff("adapterConfig", "command", String(config.command ?? ""))
          }
          onCommit={(v) =>
            isCreate
              ? set!({ command: v })
              : mark("adapterConfig", "command", v || undefined)
          }
          immediate
          className={inputClass}
          placeholder="e.g. codex"
        />
      </Field>
      <Field label="Antigravity model (optional)" hint="Use an exact slug from agy models. Blank uses your signed-in CLI default.">
        <DraftInput value={isCreate ? values!.model : eff("adapterConfig", "model", String(config.model ?? ""))}
          onCommit={(v) => isCreate ? set!({ model: v }) : mark("adapterConfig", "model", v || "")}
          immediate className={inputClass} placeholder="CLI default" />
      </Field>
      <Field label="Args (comma-separated)" hint={help.args}>
        <DraftInput
          value={
            isCreate
              ? values!.args
              : eff("adapterConfig", "args", formatArgList(config.args))
          }
          onCommit={(v) =>
            isCreate
              ? set!({ args: v })
              : mark("adapterConfig", "args", v ? parseCommaArgs(v) : undefined)
          }
          immediate
          className={inputClass}
          placeholder="Optional arguments for other coding CLIs"
        />
      </Field>
    </>
  );
}
