import "server-only";

/**
 * Backend connection. All CMS reads share one cache tag ("cms"): the backend calls
 * /api/revalidate after every admin save, so the next page view renders fresh content.
 */
export const API_URL = process.env.API_URL?.replace(/\/$/, "");
/** Safety net only — normal updates arrive through on-demand revalidation. */
const REVALIDATE = Number(process.env.CATALOG_REVALIDATE || 3600);
export const CMS_TAG = "cms";

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}/api/v1/public${path}`, {
    next: { revalidate: REVALIDATE, tags: [CMS_TAG] },
    headers: { Accept: "application/json" },
  });
  if (res.status === 404) throw new NotFound(path);
  if (!res.ok) throw new Error(`CMS API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export class NotFound extends Error {}
