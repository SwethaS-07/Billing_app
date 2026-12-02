import { Router } from "express";
import { Op, type WhereOptions } from "sequelize";
import { z } from "zod";
import { asyncHandler, HttpError, idParam, notFound, parse } from "../../lib/http.js";
import { SLUG_RE } from "../../lib/slug.js";
import { reorder, syncChildren } from "../../lib/sync.js";
import { Brand, Category, Faq, Media, Product, ProductImage, ProductSpec, Subcategory, sequelize } from "../../models/index.js";
import { scheduleRevalidate } from "../../services/revalidate.js";

export const productsRouter = Router();

const id = z.number().int().positive();
const LOW_STOCK_THRESHOLD = 5;
const optionalSku = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().max(64).nullable().default(null),
);

export const productBody = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().toLowerCase().max(160).regex(SLUG_RE, "Use lowercase letters, numbers and dashes"),
  sku: optionalSku,
  categoryId: id,
  /** Optional — leave empty to list the product directly under its category */
  subcategoryId: id.nullable().default(null),
  brandId: id.nullable().default(null),
  price: z.number().nonnegative().max(1e10),
  stock: z.number().int().min(0).max(2_147_483_647),
  shortDescription: z.string().trim().max(500).default(""),
  description: z.string().max(20_000).default(""),
  inStock: z.boolean().optional(),
  isNew: z.boolean().default(false),
  active: z.boolean().optional(),
  showOnWebsite: z.boolean().optional(),
  showInApp: z.boolean().optional(),
  seoTitle: z.string().trim().max(200).default(""),
  seoDescription: z.string().trim().max(320).default(""),
  /** Gallery in display order; the first image is the listing image */
  images: z.array(z.object({ id: id.optional().nullable(), mediaId: id, alt: z.string().trim().max(300).default("") })).max(30).default([]),
  specs: z.array(z.object({ id: id.optional().nullable(), label: z.string().trim().min(1).max(120), value: z.string().trim().min(1).max(300) })).max(40).default([]),
  faqs: z.array(z.object({ id: id.optional().nullable(), question: z.string().trim().min(1).max(300), answer: z.string().min(1).max(5000), active: z.boolean().default(true) })).max(20).default([]),
});

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  subcategoryId: z.union([z.coerce.number().int().positive(), z.literal("none")]).optional(),
  brandId: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "inactive", "all"]).default("all"),
  appStatus: z.enum(["active", "inactive", "all"]).default("all"),
  inventory: z.enum(["all", "low", "out"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(50),
});

productsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = parse(listQuery, req.query);
    const where: WhereOptions = {
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.subcategoryId === "none" ? { subcategoryId: null } : q.subcategoryId ? { subcategoryId: q.subcategoryId } : {}),
      ...(q.brandId ? { brandId: q.brandId } : {}),
      ...(q.status === "all" ? {} : { showOnWebsite: q.status === "active" }),
      ...(q.appStatus === "all" ? {} : { showInApp: q.appStatus === "active" }),
      ...(q.inventory === "out"
        ? { stock: 0 }
        : q.inventory === "low"
          ? { stock: { [Op.between]: [1, LOW_STOCK_THRESHOLD] } }
          : {}),
      ...(q.search ? { [Op.or]: [{ name: { [Op.iLike]: `%${q.search}%` } }, { sku: { [Op.iLike]: `%${q.search}%` } }, { slug: { [Op.iLike]: `%${q.search}%` } }] } : {}),
    };
    const { rows, count } = await Product.findAndCountAll({
      where,
      distinct: true,
      include: [
        { model: Category, as: "category", attributes: ["id", "name", "slug", "position"] },
        { model: Subcategory, as: "subcategory", attributes: ["id", "name", "slug"] },
        { model: Brand, as: "brand", attributes: ["id", "name"] },
        // first image only, for the thumbnail
        { model: ProductImage, as: "images", separate: true, limit: 1, order: [["position", "ASC"]], include: [{ model: Media, as: "media" }] },
      ],
      order: [[{ model: Category, as: "category" }, "position", "ASC"], ["position", "ASC"], ["id", "ASC"]],
      limit: q.pageSize,
      offset: (q.page - 1) * q.pageSize,
    });
    res.json({ items: rows, total: count, page: q.page, pageSize: q.pageSize });
  }),
);

productsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const p = await Product.findByPk(idParam(req), {
      include: [
        { model: ProductImage, as: "images", include: [{ model: Media, as: "media" }] },
        { model: ProductSpec, as: "specs" },
      ],
    });
    if (!p) throw notFound("Product");
    const faqs = await Faq.findAll({ where: { scope: "product", ownerId: p.id }, order: [["position", "ASC"]] });
    res.json({
      ...p.toJSON(),
      images: [...(p.images ?? [])].sort((a, b) => a.position - b.position),
      specs: [...(p.specs ?? [])].sort((a, b) => a.position - b.position),
      faqs,
    });
  }),
);

async function save(productId: number | null, raw: unknown) {
  const body = parse(productBody, raw);
  const { images, specs, faqs, ...fields } = body;
  const productFields = {
    ...fields,
    inStock: fields.stock > 0,
    ...(fields.active === undefined
      ? {}
      : {
          showOnWebsite: fields.showOnWebsite ?? fields.active,
          showInApp: fields.showInApp ?? fields.active,
        }),
  };

  if (!(await Category.findByPk(fields.categoryId))) throw new HttpError(422, "Category not found");
  if (fields.subcategoryId) {
    const sub = await Subcategory.findByPk(fields.subcategoryId);
    if (!sub || sub.categoryId !== fields.categoryId) throw new HttpError(422, "That sub-category does not belong to the selected category");
  }
  if (fields.brandId && !(await Brand.findByPk(fields.brandId))) throw new HttpError(422, "Brand not found");
  const mediaIds = [...new Set(images.map((i) => i.mediaId))];
  if (mediaIds.length && (await Media.count({ where: { id: mediaIds } })) !== mediaIds.length) throw new HttpError(422, "One of the images no longer exists");

  return sequelize.transaction(async (transaction) => {
    let product: Product;
    if (productId) {
      const found = await Product.findByPk(productId, { transaction });
      if (!found) throw notFound("Product");
      product = await found.update(productFields, { transaction });
    } else {
      const max = ((await Product.max("position", { where: { categoryId: productFields.categoryId }, transaction })) as number | null) ?? -1;
      product = await Product.create(
        {
          ...productFields,
          position: max + 1,
        },
        { transaction },
      );
    }
    await syncChildren(ProductImage, { productId: product.id }, images, { productId: product.id }, transaction);
    await syncChildren(ProductSpec, { productId: product.id }, specs, { productId: product.id }, transaction);
    await syncChildren(Faq, { scope: "product", ownerId: product.id }, faqs, { scope: "product", ownerId: product.id }, transaction);
    return product;
  });
}

productsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const p = await save(null, req.body);
    scheduleRevalidate();
    res.status(201).json(p);
  }),
);

/** Order of products inside listings (send the ids of one category in the desired order). */
productsRouter.put(
  "/reorder",
  asyncHandler(async (req, res) => {
    const { ids } = parse(z.object({ ids: z.array(id).min(1).max(2000) }), req.body);
    await sequelize.transaction((transaction) => reorder(Product, ids, transaction));
    scheduleRevalidate();
    res.json({ ok: true });
  }),
);

/** Bulk show/hide or stock change from the product table. */
productsRouter.patch(
  "/bulk",
  asyncHandler(async (req, res) => {
    const { ids, changes } = parse(
      z.object({
        ids: z.array(id).min(1).max(500),
        changes: z
          .object({
            active: z.boolean().optional(),
            showOnWebsite: z.boolean().optional(),
            showInApp: z.boolean().optional(),
            inStock: z.boolean().optional(),
            isNew: z.boolean().optional(),
          })
          .refine((c) => Object.keys(c).length > 0, "Nothing to change"),
      }),
      req.body,
    );
    const normalizedChanges =
      changes.active === undefined
        ? changes
        : {
            ...changes,
            showOnWebsite: changes.showOnWebsite ?? changes.active,
            showInApp: changes.showInApp ?? changes.active,
          };
    const [updated] = await Product.update(normalizedChanges, { where: { id: ids } });
    scheduleRevalidate();
    res.json({ updated });
  }),
);

productsRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const p = await save(idParam(req), req.body);
    scheduleRevalidate();
    res.json(p);
  }),
);

/** Copy a product as a hidden starting point for a similar one. */
productsRouter.post(
  "/:id/duplicate",
  asyncHandler(async (req, res) => {
    const src = await Product.findByPk(idParam(req), { include: [{ model: ProductImage, as: "images" }, { model: ProductSpec, as: "specs" }] });
    if (!src) throw notFound("Product");
    const suffix = Date.now().toString(36).slice(-4);
    const skuSuffix = `-COPY-${suffix}`;
    const copy = await sequelize.transaction(async (transaction) => {
      const { id: _id, createdAt: _c, updatedAt: _u, images, specs, ...data } = src.get({ plain: true }) as Product & { images: ProductImage[]; specs: ProductSpec[] };
      const p = await Product.create({
        ...data,
        slug: `${src.slug}-copy-${suffix}`,
        sku: src.sku
          ? `${src.sku.slice(0, 64 - skuSuffix.length)}${skuSuffix}`.toUpperCase()
          : null,
        name: `${src.name} (copy)`,
        active: false,
        showOnWebsite: false,
        showInApp: false,
      }, { transaction });
      await ProductImage.bulkCreate(images.map((i) => ({ productId: p.id, mediaId: i.mediaId, alt: i.alt, position: i.position })), { transaction });
      await ProductSpec.bulkCreate(specs.map((s) => ({ productId: p.id, label: s.label, value: s.value, position: s.position })), { transaction });
      return p;
    });
    res.status(201).json(copy);
  }),
);

productsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const productId = idParam(req);
    await sequelize.transaction(async (transaction) => {
      await Faq.destroy({ where: { scope: "product", ownerId: productId }, transaction });
      const deleted = await Product.destroy({ where: { id: productId }, transaction });
      if (!deleted) throw notFound("Product");
    });
    scheduleRevalidate();
    res.status(204).end();
  }),
);
