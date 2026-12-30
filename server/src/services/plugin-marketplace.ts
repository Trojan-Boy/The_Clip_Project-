/** Read-only plugin marketplace discovery. Never import executable manifests. */
import { readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

export type MarketplaceCategory = "workspace" | "research" | "coordination" | "developer";
export type PluginBuildState = "compiled" | "source_only" | "invalid";
export type BundledMarketplaceEntry = {
  packageName: string;
  pluginKey: string;
  displayName: string;
  description: string;
  localPath: string;
  tag: "example";
  category: MarketplaceCategory;
  source: "bundled";
  version: string | null;
  buildState: PluginBuildState;
  buildMessage: string;
};

export type BundledPluginSource = Pick<BundledMarketplaceEntry,
  "packageName" | "pluginKey" | "displayName" | "description" | "localPath" | "tag"
>;

function contained(root: string, target: string) {
  const relative = path.relative(root, target);
  return relative !== "" && !relative.startsWith(".." + path.sep)
    && relative !== ".." && !path.isAbsolute(relative);
}

function localExistingPath(root: string, candidate: string, directory: boolean): string | null {
  try {
    if (path.isAbsolute(candidate)) return null;
    const resolved = path.resolve(root, candidate);
    if (!contained(root, resolved)) return null;
    const real = realpathSync(resolved);
    if (!contained(root, real)) return null;
    const stat = statSync(real);
    return (directory ? stat.isDirectory() : stat.isFile()) ? real : null;
  } catch {
    return null;
  }
}

export function categorizeBundledPlugin(pluginKey: string): MarketplaceCategory {
  switch (pluginKey) {
    case "paperclip-file-browser-example":
    case "paperclip.hello-world-example": return "workspace";
    case "paperclip-web-research":
    case "paperclip-rag-memory":
    case "paperclip-graph-search": return "research";
    case "paperclip-swarm-coordinator": return "coordination";
    default: return "developer";
  }
}

export function inspectBundledMarketplaceEntry(source: BundledPluginSource): BundledMarketplaceEntry {
  const entry: BundledMarketplaceEntry = {
    ...source,
    category: categorizeBundledPlugin(source.pluginKey),
    source: "bundled",
    version: null,
    buildState: "invalid",
    buildMessage: "Package metadata unavailable or invalid.",
  };
  try {
    const root = realpathSync(source.localPath);
    const packageFile = localExistingPath(root, "package.json", false);
    if (!packageFile || statSync(packageFile).size > 128 * 1024) return entry;
    const metadata: unknown = JSON.parse(readFileSync(packageFile, "utf8"));
    if (!metadata || typeof metadata !== "object") return entry;
    const pkg = metadata as Record<string, unknown>;
    if (pkg.name !== source.packageName || typeof pkg.version !== "string") {
      return { ...entry, buildMessage: "Package identity/version does not match the bundled catalog." };
    }
    entry.version = pkg.version;
    const plugin = pkg.paperclipPlugin;
    if (!plugin || typeof plugin !== "object") return entry;
    const config = plugin as Record<string, unknown>;
    if (typeof config.manifest !== "string" || typeof config.worker !== "string") return entry;
    if (config.ui !== undefined && typeof config.ui !== "string") return entry;
    // Check only artifact existence and containment. No JS/TS is imported.
    const manifest = localExistingPath(root, config.manifest, false);
    const worker = localExistingPath(root, config.worker, false);
    const ui = typeof config.ui === "string" ? localExistingPath(root, config.ui, true) : true;
    if (!manifest || !worker || !ui) {
      return { ...entry, buildState: "source_only", buildMessage: "Required built manifest, worker, or UI files have not been verified. Build and review this package first." };
    }
    return {
      ...entry,
      buildState: "compiled",
      buildMessage: "Package identity and compiled files found. Manifest and runtime must still pass the existing installer checks.",
    };
  } catch {
    return entry;
  }
}
