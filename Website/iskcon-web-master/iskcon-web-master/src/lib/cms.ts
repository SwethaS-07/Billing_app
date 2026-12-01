import "server-only";
import { cache } from "react";
import { API_URL, apiGet } from "@/lib/api";
import type { SiteFaq, SiteSettings } from "@/lib/cms-types";
import { defaultFaqs, defaultSettings } from "@/lib/data/content";

type SiteSettingsResponse = {
  [K in keyof SiteSettings]?: Partial<SiteSettings[K]>;
};

function withDefaultSettings(settings: SiteSettingsResponse): SiteSettings {
  return {
    site: { ...defaultSettings.site, ...settings.site },
    navigation: { ...defaultSettings.navigation, ...settings.navigation },
    footer: { ...defaultSettings.footer, ...settings.footer },
    productPage: { ...defaultSettings.productPage, ...settings.productPage },
  };
}

/**
 * Site-wide content from the admin portal (settings, questions).
 * Without API_URL the built-in defaults are used, so the storefront still runs standalone.
 */
export const getSettings = cache(async (): Promise<SiteSettings> =>
  API_URL ? withDefaultSettings(await apiGet<SiteSettingsResponse>("/site")) : defaultSettings,
);

export const getSiteFaqs = cache(async (): Promise<SiteFaq[]> => (API_URL ? apiGet<SiteFaq[]>("/faqs") : defaultFaqs));

/** Questions for the home page: those flagged "show on home", or the first ones when none are flagged. */
export async function getHomeFaqs(limit: number) {
  const all = await getSiteFaqs();
  const flagged = all.filter((f) => f.showOnHome);
  return (flagged.length ? flagged : all).slice(0, limit);
}
