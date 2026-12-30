export function isAntigravityCli(command: string): boolean {
  const name = command.trim().replaceAll(String.fromCharCode(92), "/").split("/").pop()?.toLowerCase();
  return name === "agy" || name === "agy.exe" || name === "agy.cmd";
}
export function antigravityArgs(model?: string): string[] {
  return ["--sandbox", "--output-format", "json", "--print-timeout", "5m",
    ...(model?.trim() ? ["--model", model.trim()] : [])];
}
export function parseAntigravityResult(stdout: string, stderr: string) {
  try {
    const value = JSON.parse(stdout.trim()) as { status?: string; response?: string; error?: string };
    if (value.status !== "SUCCESS" || typeof value.response !== "string" || !value.response.trim()) {
      return { ok: false as const, reason: value.error || "Antigravity did not report a successful response." };
    }
    if (/permission (?:denied|required)|requires approval|soft.denied|not allowed/i.test(stderr)) {
      return { ok: false as const, reason: "Antigravity reported a permission restriction; review the run." };
    }
    return { ok: true as const, response: value.response };
  } catch { return { ok: false as const, reason: "Antigravity did not return a valid JSON result." }; }
}
