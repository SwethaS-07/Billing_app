/**
 * Shapes of editable JSON site settings (site, navigation, footer, product page).
 * The admin sends these; the API validates them; the website renders them.
 */
import { z } from "zod";

/* ------------------------------------------------------------------ shared */

const text = (max = 300) => z.string().trim().max(max).default("");
/** Internal path ("/collections/x", "/our-story#care") or absolute http(s) URL */
const href = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || v.startsWith("/") || /^https?:\/\//.test(v) || v.startsWith("mailto:") || v.startsWith("tel:"), "Use a path like /collections or a full https:// URL");
const mediaId = z.number().int().positive().nullable().default(null);
const link = z.object({ label: text(120).pipe(z.string().min(1, "Label is required")), href: href.pipe(z.string().min(1, "Link is required")) });

/* ---------------------------------------------------------------- settings */

export const settingSchemas = {
  site: z.object({
    name: text(80).pipe(z.string().min(1)),
    legalName: text(120).pipe(z.string().min(1)),
    tagline: text(160),
    description: text(400),
    homeTitle: text(200),
    keywords: z.array(z.string().trim().max(60)).max(40).default([]),
    email: z.string().trim().max(254).default(""),
    phone: text(40),
    hours: text(160),
    address: z
      .object({
        streetAddress: text(200),
        addressLocality: text(100),
        addressRegion: text(100),
        postalCode: text(20),
        addressCountry: text(2),
      })
      .default({ streetAddress: "", addressLocality: "", addressRegion: "", postalCode: "", addressCountry: "IN" }),
    social: z.array(z.object({ name: text(40).pipe(z.string().min(1)), href: href })).max(12).default([]),
    shipsTo: z.array(z.string().trim().length(2).toUpperCase()).max(250).default([]),
    defaultShareImageId: mediaId,
  }),
  navigation: z.object({
    headerContactLabel: text(40),
    headerContactHref: href.default("/contact"),
    allCreationsLabel: text(60),
    menuLinks: z.array(link).max(20).default([]),
    searchSuggestions: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  }),
  footer: z.object({
    columns: z
      .array(z.object({ title: text(60).pipe(z.string().min(1)), intro: text(400), links: z.array(link).max(12).default([]) }))
      .max(6)
      .default([]),
    newsletterTitle: text(80),
    newsletterText: text(300),
    copyright: text(200),
  }),
  productPage: z.object({
    perks: z.array(z.object({ icon: z.enum(["truck", "gift", "chat"]).default("truck"), text: text(160).pipe(z.string().min(1)), href: href.default("") })).max(6).default([]),
    deliveryTitle: text(80),
    deliveryText: text(1000),
    naturalNote: text(300),
  }),
} as const;

export type SettingKey = keyof typeof settingSchemas;
export const SETTING_KEYS = Object.keys(settingSchemas) as SettingKey[];
