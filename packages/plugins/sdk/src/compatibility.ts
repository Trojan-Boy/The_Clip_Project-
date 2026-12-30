/** Offline, side-effect-free manifest validation for plugin authors.
 * This is not an install, signature check, or authorization decision.
 * Newer manifest fields unsupported by this SDK are explicitly reported.
 */
import { pluginManifestV1Schema, PLUGIN_API_VERSION, PLUGIN_CAPABILITIES } from "@paperclipai/shared";

export function getPluginSdkCompatibility() {
  return {
    supportedApiVersions: [PLUGIN_API_VERSION],
    sdkRange: "1.x",
    capabilities: [...PLUGIN_CAPABILITIES],
  };
}

export function validatePluginManifest(input: unknown) {
  const result = pluginManifestV1Schema.safeParse(input);
  if (!result.success) {
    return {
      valid: false as const,
      errors: result.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
    };
  }
  // Zod strips unknown top-level keys. Surface those keys so newer manifests
  // cannot appear compatible when the host silently ignores their features.
  const unsupportedFields = Object.keys(input as Record<string, unknown>)
    .filter((key) => !Object.prototype.hasOwnProperty.call(result.data, key));
  if (unsupportedFields.length > 0) {
    return {
      valid: false as const,
      errors: unsupportedFields.map((key) => ({ path: key, message: "Unsupported manifest field on this host" })),
    };
  }
  return { valid: true as const, manifest: result.data };
}
