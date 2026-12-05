/**
 * Read model for the website. Shapes match the storefront's `src/lib/types.ts`,
 * so the Next.js app consumes them without mapping.
 */
import { Op, type OrderItem } from "sequelize";
import {
  Brand,
  Category,
  CategoryBrand,
  Faq,
  Media,
  Product,
  ProductImage,
  ProductSpec,
  Setting,
  Subcategory,
} from "../models/index.js";
import { SETTING_KEYS, settingSchemas, type SettingKey } from "./content-schemas.js";
import { env } from "../config/env.js";

export type ImageAsset = { src: string; width: number; height: number; alt: string; title: string; focal: string };

export function normalizeMediaUrl(url: string, localPublicUrl: string): string {
  const localUpload = url.match(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/uploads\/(.+)$/i);
  return localUpload ? `${localPublicUrl.replace(/\/$/, "")}/${localUpload[1]}` : url;
}

export const toImage = (m: Media | null | undefined, altOverride?: string): ImageAsset | null =>
  m
    ? {
        src: normalizeMediaUrl(m.url, env.LOCAL_PUBLIC_URL),
        width: m.width,
        height: m.height,
        alt: altOverride || m.alt,
        title: m.title,
        focal: `${m.focalX}% ${m.focalY}%`,
      }
    : null;

const byPosition: OrderItem[] = [["position", "ASC"], ["id", "ASC"]];

/* ------------------------------------------------------------------- faqs */

async function faqsFor(scope: "category" | "product", ownerIds: number[]) {
  if (!ownerIds.length) return new Map<number, { q: string; a: string }[]>();
  const rows = await Faq.findAll({
    where: { scope, ownerId: { [Op.in]: ownerIds }, active: true },
    order: byPosition,
  });
  const map = new Map<number, { q: string; a: string }[]>();
  for (const f of rows) {
    const list = map.get(f.ownerId!) ?? [];
    list.push({ q: f.question, a: f.answer });
    map.set(f.ownerId!, list);
  }
  return map;
}

export async function siteFaqs() {
  const rows = await Faq.findAll({ where: { scope: "site", active: true }, order: byPosition });
  return rows.map((f) => ({ q: f.question, a: f.answer, showOnHome: f.showOnHome }));
}

/* ------------------------------------------------------------- categories */

export async function publicCollections() {
  const rows = await Category.findAll({
    where: { active: true },
    order: byPosition,
    include: [
      { model: Media, as: "image" },
      { model: Subcategory, as: "subcategories", where: { active: true }, required: false },
      {
        model: CategoryBrand,
        as: "brandTiles",
        required: false,
        include: [
          { model: Brand, as: "brand", where: { active: true }, include: [{ model: Media, as: "image" }] },
          { model: Media, as: "image" },
        ],
      },
    ],
  });
  const faqs = await faqsFor("category", rows.map((c) => c.id));

  return rows.map((c) => {
    const subs = [...(c.subcategories ?? [])].sort((a, b) => a.position - b.position || a.id - b.id);
    const tiles = [...(c.brandTiles ?? [])].filter((t) => t.brand).sort((a, b) => a.position - b.position || a.id - b.id);
    return {
      slug: c.slug,
      name: c.name,
      tagline: c.tagline,
      description: c.description,
      image: toImage(c.image),
      seoTitle: c.seoTitle,
      seoDescription: c.seoDescription,
      subcategories: subs.map((s) => ({ slug: s.slug, name: s.name })),
      brands: tiles
        .map((t) => ({ slug: t.brand!.slug, name: t.brand!.name, image: toImage(t.image ?? t.brand!.image) }))
        .filter((b) => b.image),
      guide: { intro: c.guideIntro || c.description, faqs: faqs.get(c.id) ?? [] },
    };
  });
}

/* --------------------------------------------------------------- products */

async function productsForPlatform(
  platform: "showOnWebsite" | "showInApp",
  requireImage = true,
) {
  const rows = await Product.findAll({
    where: { [platform]: true },
    include: [
      { model: Category, as: "category", where: { active: true }, attributes: ["id", "slug", "position"] },
      { model: Subcategory, as: "subcategory", attributes: ["slug", "active"] },
      { model: Brand, as: "brand", attributes: ["slug", "active"] },
      { model: ProductImage, as: "images", include: [{ model: Media, as: "media" }] },
      { model: ProductSpec, as: "specs" },
    ],
    // Category order first (as arranged in admin), then product order within the category
    order: [
      [{ model: Category, as: "category" }, "position", "ASC"],
      ["position", "ASC"],
      ["id", "ASC"],
    ],
  });
  const faqs = await faqsFor("product", rows.map((p) => p.id));

  return rows
    .map((p) => {
      const images = [...(p.images ?? [])]
        .sort((a, b) => a.position - b.position || a.id - b.id)
        .map((i) => toImage(i.media, i.alt))
        .filter((i): i is ImageAsset => i !== null);
      const specs = [...(p.specs ?? [])].sort((a, b) => a.position - b.position || a.id - b.id);
      const productFaqs = faqs.get(p.id);
      return {
        slug: p.slug,
        sku: p.sku,
        name: p.name,
        showOnWebsite: p.showOnWebsite,
        showInApp: p.showInApp,
        collection: p.category!.slug,
        ...(p.subcategory?.active ? { subcategory: p.subcategory.slug } : {}),
        ...(p.brand?.active ? { brand: p.brand.slug } : {}),
        price: p.price,
        shortDescription: p.shortDescription,
        description: p.description,
        stock: p.stock,
        images,
        specs: specs.map((s) => ({ label: s.label, value: s.value })),
        inStock: p.stock > 0,
        isNew: p.isNew,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        ...(productFaqs?.length ? { faqs: productFaqs } : {}),
      };
    })
    .filter((p) => !requireImage || p.images.length > 0);
}

export async function publicProducts() {
  return productsForPlatform("showOnWebsite");
}

export async function publicAppProducts() {
  return productsForPlatform("showInApp", false);
}

/* --------------------------------------------------------------- settings */

export async function readSettings() {
  const rows = await Setting.findAll({ where: { key: { [Op.in]: SETTING_KEYS } } });
  const out = {} as { [K in SettingKey]: ReturnType<(typeof settingSchemas)[K]["parse"]> };
  for (const key of SETTING_KEYS) {
    const row = rows.find((r) => r.key === key);
    // Re-parse so missing fields get their defaults
    const parsed = settingSchemas[key].safeParse(row?.value ?? {});
    (out as Record<string, unknown>)[key] = parsed.success ? parsed.data : (row?.value ?? {});
  }
  return out;
}

export async function publicSite() {
  const s = await readSettings();
  const shareId = s.site.defaultShareImageId;
  const share = shareId ? await Media.findByPk(shareId) : null;
  return { ...s, site: { ...s.site, defaultShareImage: toImage(share) } };
}

