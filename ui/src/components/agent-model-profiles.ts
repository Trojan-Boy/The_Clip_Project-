export const LOCAL_QWEN_MODEL = "qwen3-vl:2b";
export const CLOUD_API_MODEL = "google/gemini-2.5-flash";
export type ModelMode = "ollama" | "openrouter";
export type ModelProfile = { model?: string; baseUrl?: string; credentialSecretId?: string; credentialVersion?: "latest" | number };
export type ModelProfiles = Partial<Record<ModelMode, ModelProfile>>;
export function preserveModelProfile(previous: ModelMode, next: ModelMode, current: ModelProfile, saved: ModelProfiles = {}) {
  const profiles = { ...saved, [previous]: { ...saved[previous], model: current.model, baseUrl: current.baseUrl } };
  const target = profiles[next];
  return { profiles, model: target?.model || (next === "ollama" ? LOCAL_QWEN_MODEL : CLOUD_API_MODEL), baseUrl: target?.baseUrl || "" };
}
export function openRouterSecretBindings(env: Record<string, unknown>, secretId: string) {
  const next = { ...env };
  if (secretId) next.OPENROUTER_API_KEY = { type: "secret_ref", secretId, version: "latest" };
  else delete next.OPENROUTER_API_KEY;
  return next;
}


// Keep the cloud credential reference dormant in local mode, not in the runtime environment.
// This makes local execution independent of a missing or rotated cloud key.
export function switchModelEnvironment(env: Record<string, unknown>, next: ModelMode, profiles: ModelProfiles) {
  const newProfiles = { ...profiles, openrouter: { ...profiles.openrouter } };
  const nextEnv = { ...env };
  const existing = nextEnv.OPENROUTER_API_KEY as { type?: string; secretId?: string; version?: "latest" | number } | undefined;
  if (next === "ollama") {
    if (existing?.type === "secret_ref" && existing.secretId) {
      newProfiles.openrouter.credentialSecretId = existing.secretId;
      newProfiles.openrouter.credentialVersion = existing.version ?? "latest";
    } else {
      delete newProfiles.openrouter.credentialSecretId;
      delete newProfiles.openrouter.credentialVersion;
    }
    delete nextEnv.OPENROUTER_API_KEY;
  } else if (newProfiles.openrouter.credentialSecretId) {
    nextEnv.OPENROUTER_API_KEY = { type: "secret_ref", secretId: newProfiles.openrouter.credentialSecretId,
      version: newProfiles.openrouter.credentialVersion ?? "latest" };
  }
  return { env: nextEnv, profiles: newProfiles };
}
