import { Router } from "express";
import { col, fn } from "sequelize";
import { z } from "zod";
import { asyncHandler, idParam, notFound, parse } from "../../lib/http.js";
import { SLUG_RE } from "../../lib/slug.js";
import { Brand, Media, Product } from "../../models/index.js";
import { scheduleRevalidate } from "../../services/revalidate.js";

export const brandsRouter = Router();

const brandBody = z.object({
  name: z.string().trim().min(1).max(140),
  slug: z.string().trim().toLowerCase().max(140).regex(SLUG_RE, "Use lowercase letters, numbers and dashes"),
  description: z.string().max(5000).default(""),
  /** Default tile image; a category can override it */
  imageId: z.number().int().positive().nullable().default(null),
  active: z.boolean().default(true),
});

brandsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await Brand.findAll({ order: [["name", "ASC"]], include: [{ model: Media, as: "image" }] });
    const counts = (await Product.findAll({ attributes: ["brandId", [fn("COUNT", col("id")), "count"]], group: ["brandId"], raw: true })) as unknown as { brandId: number | null; count: string }[];
    res.json(rows.map((b) => ({ ...b.toJSON(), productCount: Number(counts.find((c) => c.brandId === b.id)?.count ?? 0) })));
  }),
);

brandsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const b = await Brand.create(parse(brandBody, req.body));
    scheduleRevalidate();
    res.status(201).json(b);
  }),
);

brandsRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const b = await Brand.findByPk(idParam(req));
    if (!b) throw notFound("Brand");
    await b.update(parse(brandBody, req.body));
    scheduleRevalidate();
    res.json(b);
  }),
);

/** Products keep existing; they are simply no longer linked to the brand. */
brandsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const deleted = await Brand.destroy({ where: { id: idParam(req) } });
    if (!deleted) throw notFound("Brand");
    scheduleRevalidate();
    res.status(204).end();
  }),
);
