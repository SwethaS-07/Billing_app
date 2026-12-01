import { Router } from "express";
import { fn, col } from "sequelize";
import { z } from "zod";
import { asyncHandler, HttpError, idParam, notFound, parse } from "../../lib/http.js";
import { SLUG_RE } from "../../lib/slug.js";
import { reorder, syncChildren } from "../../lib/sync.js";
import { Brand, Category, CategoryBrand, Faq, Media, Product, Subcategory, sequelize } from "../../models/index.js";
import { scheduleRevalidate } from "../../services/revalidate.js";

export const categoriesRouter = Router();

const slug = z.string().trim().toLowerCase().max(140).regex(SLUG_RE, "Use lowercase letters, numbers and dashes");
const id = z.number().int().positive();

const categoryBody = z.object({
  name: z.string().trim().min(1).max(140),
  slug,
  tagline: z.string().trim().max(200).default(""),
  description: z.string().max(5000).default(""),
  imageId: id.nullable().default(null),
  guideIntro: z.string().max(10_000).default(""),
  seoTitle: z.string().trim().max(200).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  active: z.boolean().default(true),
  /** Optional. Order in the array = order of the tabs on the website. */
  subcategories: z
    .array(z.object({ id: id.optional().nullable(), name: z.string().trim().min(1).max(140), slug, description: z.string().max(2000).default(""), active: z.boolean().default(true) }))
    .max(50)
    .default([]),
  /** Brand tiles shown under the tabs, in order */
  brandTiles: z.array(z.object({ id: id.optional().nullable(), brandId: id, imageId: id.nullable().default(null) })).max(40).default([]),
  /** Questions shown under the listing */
  faqs: z.array(z.object({ id: id.optional().nullable(), question: z.string().trim().min(1).max(300), answer: z.string().min(1).max(5000), active: z.boolean().default(true) })).max(30).default([]),
});

function assertUnique<T>(items: T[], key: (t: T) => string | number, what: string) {
  const seen = new Set<string | number>();
  for (const it of items) {
    const k = key(it);
    if (seen.has(k)) throw new HttpError(422, `Duplicate ${what}: ${k}`);
    seen.add(k);
  }
}

/** List with product counts (for the admin table). */
categoriesRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await Category.findAll({
      order: [["position", "ASC"], ["id", "ASC"]],
      include: [{ model: Media, as: "image" }, { model: Subcategory, as: "subcategories", attributes: ["id", "name", "slug", "position", "active"] }],
    });
    const counts = (await Product.findAll({ attributes: ["categoryId", [fn("COUNT", col("id")), "count"]], group: ["categoryId"], raw: true })) as unknown as { categoryId: number; count: string }[];
    res.json(
      rows.map((c) => ({
        ...c.toJSON(),
        subcategories: [...(c.subcategories ?? [])].sort((a, b) => a.position - b.position),
        productCount: Number(counts.find((x) => x.categoryId === c.id)?.count ?? 0),
      })),
    );
  }),
);

categoriesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const c = await Category.findByPk(idParam(req), {
      include: [
        { model: Media, as: "image" },
        { model: Subcategory, as: "subcategories" },
        { model: CategoryBrand, as: "brandTiles", include: [{ model: Brand, as: "brand" }, { model: Media, as: "image" }] },
      ],
    });
    if (!c) throw notFound("Category");
    const faqs = await Faq.findAll({ where: { scope: "category", ownerId: c.id }, order: [["position", "ASC"]] });
    const subProductCounts = (await Product.findAll({ where: { categoryId: c.id }, attributes: ["subcategoryId", [fn("COUNT", col("id")), "count"]], group: ["subcategoryId"], raw: true })) as unknown as { subcategoryId: number | null; count: string }[];
    res.json({
      ...c.toJSON(),
      subcategories: [...(c.subcategories ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({ ...s.toJSON(), productCount: Number(subProductCounts.find((x) => x.subcategoryId === s.id)?.count ?? 0) })),
      brandTiles: [...(c.brandTiles ?? [])].sort((a, b) => a.position - b.position),
      faqs,
    });
  }),
);

async function save(categoryId: number | null, raw: unknown) {
  const body = parse(categoryBody, raw);
  assertUnique(body.subcategories, (s) => s.slug, "sub-category slug");
  assertUnique(body.brandTiles, (t) => t.brandId, "brand tile");
  const { subcategories, brandTiles, faqs, ...fields } = body;

  return sequelize.transaction(async (transaction) => {
    let category: Category;
    if (categoryId) {
      const found = await Category.findByPk(categoryId, { transaction });
      if (!found) throw notFound("Category");
      category = await found.update(fields, { transaction });
    } else {
      const max = ((await Category.max("position", { transaction })) as number | null) ?? -1;
      category = await Category.create({ ...fields, position: max + 1 }, { transaction });
    }
    // Safety net: a row sent without its id but matching an existing one (same slug / brand) is the
    // same row — so products never lose their sub-category because a client dropped an id.
    const [existingSubs, existingTiles] = await Promise.all([
      Subcategory.findAll({ where: { categoryId: category.id }, transaction }),
      CategoryBrand.findAll({ where: { categoryId: category.id }, transaction }),
    ]);
    const subs = subcategories.map((s) => ({ ...s, id: s.id ?? existingSubs.find((e) => e.slug === s.slug)?.id ?? null }));
    const tiles = brandTiles.map((t) => ({ ...t, id: t.id ?? existingTiles.find((e) => e.brandId === t.brandId)?.id ?? null }));
    await syncChildren(Subcategory, { categoryId: category.id }, subs, { categoryId: category.id }, transaction);
    await syncChildren(CategoryBrand, { categoryId: category.id }, tiles, { categoryId: category.id }, transaction);
    await syncChildren(Faq, { scope: "category", ownerId: category.id }, faqs, { scope: "category", ownerId: category.id }, transaction);
    return category;
  });
}

categoriesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const c = await save(null, req.body);
    scheduleRevalidate();
    res.status(201).json(c);
  }),
);

/** Drag-and-drop order of categories (menu, home grid, tabs). */
categoriesRouter.put(
  "/reorder",
  asyncHandler(async (req, res) => {
    const { ids } = parse(z.object({ ids: z.array(id).min(1) }), req.body);
    await reorder(Category, ids);
    scheduleRevalidate();
    res.json({ ok: true });
  }),
);

categoriesRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const c = await save(idParam(req), req.body);
    scheduleRevalidate();
    res.json(c);
  }),
);

categoriesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const categoryId = idParam(req);
    const count = await Product.count({ where: { categoryId } });
    if (count) throw new HttpError(409, `Move or delete its ${count} product(s) first.`);
    await sequelize.transaction(async (transaction) => {
      await Faq.destroy({ where: { scope: "category", ownerId: categoryId }, transaction });
      const deleted = await Category.destroy({ where: { id: categoryId }, transaction });
      if (!deleted) throw notFound("Category");
    });
    scheduleRevalidate();
    res.status(204).end();
  }),
);
