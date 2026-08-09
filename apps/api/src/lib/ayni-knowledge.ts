import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const AYNI_CONTENT_ROOT = resolve(__dirname, "../../content/ayni");

export type AyniKnowledgeRole = "producer" | "association" | "buyer";

const cache = new Map<AyniKnowledgeRole, string>();

/**
 * Loads role knowledge + dashboard UI map for Ayni system prompts.
 * Layout: `apps/api/content/ayni/{role}/knowledge.md` + `dashboard-ui.md`.
 */
export function loadAyniRoleDocuments(role: AyniKnowledgeRole): string {
  const useCache = process.env.NODE_ENV === "production";
  if (useCache) {
    const cached = cache.get(role);
    if (cached) return cached;
  }

  const dir = resolve(AYNI_CONTENT_ROOT, role);
  const knowledge = readFileSync(resolve(dir, "knowledge.md"), "utf8");
  const dashboardUi = readFileSync(resolve(dir, "dashboard-ui.md"), "utf8");
  const combined = `${knowledge.trim()}\n\n---\n\n${dashboardUi.trim()}\n`;
  if (useCache) cache.set(role, combined);
  return combined;
}

/** Test helper / hot-reload in dev if needed. */
export function clearAyniKnowledgeCache() {
  cache.clear();
}
