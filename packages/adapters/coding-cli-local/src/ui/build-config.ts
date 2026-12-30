import type { CreateConfigValues } from "@paperclipai/adapter-utils";

function parseCommaArgs(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildCodingCliLocalConfig(v: CreateConfigValues): Record<string, unknown> {
  const ac: Record<string, unknown> = {};
  if (v.cwd) { ac.cwd = v.cwd; if (v.command?.toLowerCase().match(/(?:^|[\\/])agy(?:\.exe|\.cmd)?$/)) ac.lockWorkingDirectory = true; }
  if (v.command) ac.command = v.command;
  if (v.args) ac.args = parseCommaArgs(v.args);
  if (v.model) ac.model = v.model;
  if (v.promptTemplate) ac.promptTemplate = v.promptTemplate;
  if (Object.keys(v.envBindings ?? {}).length) ac.env = v.envBindings;
  ac.timeoutSec = v.timeoutSec && v.timeoutSec > 0 ? v.timeoutSec : 330;
  ac.graceSec = 20;
  return ac;
}
