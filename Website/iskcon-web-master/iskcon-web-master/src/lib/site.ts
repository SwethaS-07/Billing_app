/**
 * Deployment-level constants only. Everything editable (names, contact details, social links,
 * shipping countries…) comes from the admin portal — see `getSettings()` in `@/lib/cms`.
 */
export const siteConfig = {
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  locale: "en_IN",
} as const;

export const absoluteUrl = (path = "/") => `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
