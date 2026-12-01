import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";

let timer: NodeJS.Timeout | undefined;
let lastRun: { at: string; ok: boolean; status?: number } | null = null;

/**
 * Tells the Next.js site to drop its cached CMS data, so the next page refresh shows the change.
 * Debounced: a burst of saves (e.g. drag-reordering) triggers one call.
 */
export function scheduleRevalidate(delayMs = 400) {
  if (!env.WEB_URL || !env.REVALIDATE_SECRET) return;
  clearTimeout(timer);
  timer = setTimeout(() => void revalidateNow(), delayMs);
}

export async function revalidateNow() {
  if (!env.WEB_URL || !env.REVALIDATE_SECRET) {
    return { ok: false, reason: "WEB_URL / REVALIDATE_SECRET not configured" };
  }
  try {
    const res = await fetch(`${env.WEB_URL.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-revalidate-secret": env.REVALIDATE_SECRET },
      body: JSON.stringify({ tag: "cms" }),
      signal: AbortSignal.timeout(8000),
    });
    lastRun = { at: new Date().toISOString(), ok: res.ok, status: res.status };
    if (!res.ok) logger.warn({ status: res.status }, "Website revalidation failed");
    return { ok: res.ok, status: res.status };
  } catch (err) {
    lastRun = { at: new Date().toISOString(), ok: false };
    logger.warn({ err: (err as Error).message }, "Website revalidation unreachable");
    return { ok: false, reason: (err as Error).message };
  }
}

export const lastRevalidation = () => lastRun;
