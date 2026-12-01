/**
 * Seeds an empty database with the storefront's current content (exported from the website by
 * `npm run export:content` in iskcon-web) and creates the first admin user.
 *
 *   npm run seed            # only when the catalog is empty
 *   npm run seed -- --reset # wipe catalog/content tables first (keeps users)
 *
 * Images are read from the website's /public folder and uploaded through the configured storage
 * driver (local disk or E2E Object Storage), so seeded media behaves exactly like admin uploads.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { logger } from "../lib/logger.js";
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
  sequelize,
} from "../models/index.js";
import { ingestImage } from "../services/media.js";
import { ensureAdmin } from "./admin.js";
import { storage } from "../services/storage/index.js";

type Img = { src: string; width: number; height: number; alt: string };
type SeedCollection = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  image: Img;
  subcategories?: { slug: string; name: string }[];
  brands?: { slug: string; name: string; image: Img }[];
  guide?: { intro: string; faqs: { q: string; a: string }[] };
};
type SeedProduct = {
  slug: string;
  sku: string;
  name: string;
  collection: string;
  subcategory?: string;
  brand?: string;
  price: number;
  shortDescription: string;
  description: string;
  images: Img[];
  specs: { label: string; value: string }[];
  inStock: boolean;
  isNew?: boolean;
  faqs?: { q: string; a: string }[];
};
type SeedFile = {
  settings: Record<string, Record<string, unknown>>;
  faqs: { q: string; a: string; showOnHome?: boolean }[];
  collections: SeedCollection[];
  products: SeedProduct[];
};

const IMAGE_DIR = path.resolve(process.env.SEED_IMAGE_DIR ?? "../iskcon-web/public");
const reset = process.argv.includes("--reset");

async function wipe() {
  const media = await Media.findAll({ attributes: ["storageKey"] });
  await sequelize.query(
    'TRUNCATE "faqs","product_specs","product_images","products","category_brands","brands","subcategories","categories","settings","media" RESTART IDENTITY CASCADE',
  );
  await Promise.all(media.map((m) => storage.remove(m.storageKey).catch(() => undefined)));
  logger.info("Cleared content tables");
}

async function main() {
  await sequelize.authenticate();
  await ensureAdmin();

  if (reset) await wipe();
  else if ((await Category.count()) > 0) {
    logger.info("Catalog already has data — nothing to seed (use --reset to start over)");
    return;
  }

  const seed = JSON.parse(await readFile(new URL("./content.json", import.meta.url), "utf8")) as SeedFile;

  /* ---- media: upload every distinct image once ---- */
  const mediaBySrc = new Map<string, Media>();
  async function media(img: Img | null | undefined) {
    if (!img?.src) return null;
    const hit = mediaBySrc.get(img.src);
    if (hit) return hit;
    const file = path.join(IMAGE_DIR, img.src.replace(/^\//, ""));
    const buffer = await readFile(file);
    const m = await ingestImage({ buffer, mimetype: img.src.endsWith(".png") ? "image/png" : "image/jpeg", originalname: path.basename(file) }, { alt: img.alt, title: img.alt });
    mediaBySrc.set(img.src, m);
    return m;
  }

  /* ---- brands (shared across categories by slug) ---- */
  const brandBySlug = new Map<string, Brand>();
  for (const c of seed.collections) {
    for (const b of c.brands ?? []) {
      if (brandBySlug.has(b.slug)) continue;
      const img = await media(b.image);
      brandBySlug.set(b.slug, await Brand.create({ slug: b.slug, name: b.name, imageId: img?.id ?? null }));
    }
  }

  /* ---- categories, sub-categories, tiles, guide questions ---- */
  const categoryBySlug = new Map<string, Category>();
  const subBy = new Map<string, Subcategory>(); // "category/sub"
  for (const [position, c] of seed.collections.entries()) {
    const img = await media(c.image);
    const cat = await Category.create({
      slug: c.slug,
      name: c.name,
      tagline: c.tagline,
      description: c.description,
      imageId: img?.id ?? null,
      guideIntro: c.guide?.intro ?? "",
      position,
    });
    categoryBySlug.set(c.slug, cat);
    for (const [i, s] of (c.subcategories ?? []).entries()) {
      subBy.set(`${c.slug}/${s.slug}`, await Subcategory.create({ categoryId: cat.id, slug: s.slug, name: s.name, position: i }));
    }
    for (const [i, b] of (c.brands ?? []).entries()) {
      const tileImg = await media(b.image);
      await CategoryBrand.create({ categoryId: cat.id, brandId: brandBySlug.get(b.slug)!.id, imageId: tileImg?.id ?? null, position: i });
    }
    for (const [i, f] of (c.guide?.faqs ?? []).entries()) {
      await Faq.create({ scope: "category", ownerId: cat.id, question: f.q, answer: f.a, position: i });
    }
  }

  /* ---- products ---- */
  const productBySlug = new Map<string, Product>();
  const positionIn = new Map<string, number>();
  for (const p of seed.products) {
    const cat = categoryBySlug.get(p.collection);
    if (!cat) {
      logger.warn(`Skipping ${p.slug}: unknown category ${p.collection}`);
      continue;
    }
    const position = positionIn.get(p.collection) ?? 0;
    positionIn.set(p.collection, position + 1);
    const prod = await Product.create({
      slug: p.slug,
      sku: p.sku,
      name: p.name,
      categoryId: cat.id,
      subcategoryId: p.subcategory ? (subBy.get(`${p.collection}/${p.subcategory}`)?.id ?? null) : null,
      brandId: p.brand ? (brandBySlug.get(p.brand)?.id ?? null) : null,
      price: p.price,
      shortDescription: p.shortDescription,
      description: p.description,
      inStock: p.inStock,
      isNew: !!p.isNew,
      position,
    });
    productBySlug.set(p.slug, prod);
    for (const [i, img] of p.images.entries()) {
      const m = await media(img);
      if (m) await ProductImage.create({ productId: prod.id, mediaId: m.id, alt: img.alt === m.alt ? "" : img.alt, position: i });
    }
    await ProductSpec.bulkCreate(p.specs.map((s, i) => ({ productId: prod.id, label: s.label, value: s.value, position: i })));
    for (const [i, f] of (p.faqs ?? []).entries()) {
      await Faq.create({ scope: "product", ownerId: prod.id, question: f.q, answer: f.a, position: i });
    }
  }

  /* ---- site questions ---- */
  for (const [i, f] of seed.faqs.entries()) {
    await Faq.create({ scope: "site", ownerId: null, question: f.q, answer: f.a, showOnHome: !!f.showOnHome, position: i });
  }

  /* ---- settings ---- */
  for (const [key, value] of Object.entries(seed.settings)) {
    const v = { ...value };
    if (key === "site") {
      const share = await media(v.defaultShareImage as Img | null);
      delete v.defaultShareImage;
      v.defaultShareImageId = share?.id ?? null;
    }
    await Setting.upsert({ key, value: v });
  }

  logger.info(
    `Seeded ${categoryBySlug.size} categories, ${subBy.size} sub-categories, ${brandBySlug.size} brands, ${productBySlug.size} products, ${mediaBySrc.size} images`,
  );
}

main()
  .catch((err) => {
    logger.error(err);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
