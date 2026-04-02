import { db } from "@workspace/db";
import { botResponseConfigs } from "@workspace/db";

let configCache: Record<string, string> = {};
let lastFetch = 0;

export async function getConfig(key: string): Promise<string> {
  const now = Date.now();
  if (now - lastFetch > 30_000) {
    const rows = await db.select().from(botResponseConfigs);
    configCache = {};
    for (const row of rows) {
      configCache[row.key] = row.value;
    }
    lastFetch = now;
  }
  return configCache[key] ?? "";
}

export async function getAllConfig(): Promise<Record<string, string>> {
  await getConfig("_ping");
  return { ...configCache };
}

export function invalidateCache() {
  lastFetch = 0;
}
