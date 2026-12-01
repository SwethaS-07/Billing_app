/** URL-safe slug: "Women's Chains & Rings" -> "womens-chains-rings" */
export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
