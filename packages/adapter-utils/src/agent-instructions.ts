import fs from "node:fs/promises";
import path from "node:path";

const MAX_INSTRUCTIONS_BYTES = 64 * 1024;

function nonEmpty(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Load the explicitly configured instructions entry, not arbitrary files in the
 * workspace. This is server-side prompt preparation: no CLI file access is needed.
 * A configured but missing/unreadable entry fails closed instead of silently
 * running the agent without its saved instructions.
 */
export async function readConfiguredAgentInstructions(config: Record<string, unknown>): Promise<string> {
  const rootValue = nonEmpty(config.instructionsRootPath);
  let fileValue = nonEmpty(config.instructionsFilePath);
  if (!fileValue && rootValue) {
    fileValue = path.resolve(rootValue, nonEmpty(config.instructionsEntryFile) ?? "AGENTS.md");
  }
  if (!fileValue) return "";

  const cwd = nonEmpty(config.cwd);
  if (!path.isAbsolute(fileValue) && (!cwd || !path.isAbsolute(cwd))) {
    throw new Error("Relative instructions file path requires an absolute configured working directory.");
  }
  const filePath = path.resolve(cwd ?? process.cwd(), fileValue);
  const realFile = await fs.realpath(filePath);
  if (rootValue) {
    if (!path.isAbsolute(rootValue)) throw new Error("Instructions bundle root must be absolute.");
    const realRoot = await fs.realpath(rootValue);
    const relative = path.relative(realRoot, realFile);
    if (!relative || relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
      throw new Error("Instructions entry must stay within its configured bundle root.");
    }
  }
  const stat = await fs.stat(realFile);
  if (!stat.isFile()) throw new Error("Instructions entry is not a regular file.");
  if (stat.size > MAX_INSTRUCTIONS_BYTES) {
    throw new Error("Instructions entry exceeds the 64 KiB limit. Shorten the entry file before running.");
  }
  const handle = await fs.open(realFile, "r");
  try {
    const buffer = Buffer.alloc(MAX_INSTRUCTIONS_BYTES + 1);
    let total = 0;
    while (total < buffer.length) {
      const { bytesRead } = await handle.read(buffer, total, buffer.length - total, total);
      if (!bytesRead) break;
      total += bytesRead;
    }
    if (total > MAX_INSTRUCTIONS_BYTES) {
      throw new Error("Instructions entry exceeds the 64 KiB limit. Shorten the entry file before running.");
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, total)).trim();
    return text ? "## Agent-specific instructions (saved in Clip)\n\n" + text : "";
  } finally {
    await handle.close();
  }
}