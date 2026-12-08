import { Router } from "express";
import multer from "multer";
import { Op } from "sequelize";
import { z } from "zod";
import { asyncHandler, HttpError, idParam, notFound, parse } from "../../lib/http.js";
import { logger } from "../../lib/logger.js";
import { Brand, Category, CategoryBrand, Media, ProductImage, Setting } from "../../models/index.js";
import { ingestImage, ingestImageBatch, MAX_UPLOAD_BYTES } from "../../services/media.js";
import { scheduleRevalidate } from "../../services/revalidate.js";
import { storage } from "../../services/storage/index.js";

export const mediaRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 20 } });

mediaRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = parse(
      z.object({ search: z.string().trim().max(100).optional(), page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(200).default(48) }),
      req.query,
    );
    const where = q.search
      ? { [Op.or]: [{ alt: { [Op.iLike]: `%${q.search}%` } }, { title: { [Op.iLike]: `%${q.search}%` } }, { originalName: { [Op.iLike]: `%${q.search}%` } }] }
      : {};
    const { rows, count } = await Media.findAndCountAll({ where, order: [["createdAt", "DESC"]], limit: q.pageSize, offset: (q.page - 1) * q.pageSize });
    res.json({ items: rows, total: count, page: q.page, pageSize: q.pageSize });
  }),
);

mediaRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const m = await Media.findByPk(idParam(req));
    if (!m) throw notFound("Image");
    res.json({ ...m.toJSON(), usage: await usageOf(m.id) });
  }),
);

/** Upload one or more images (multipart field "files"). */
mediaRouter.post(
  "/",
  upload.array("files", 20),
  asyncHandler(async (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) throw new HttpError(400, "Choose at least one image");
    const result = await ingestImageBatch(files, ingestImage);
    const failed = result.failed.map(({ fileName, error }) => {
      logger.warn({ err: error, fileName }, "Image upload failed");
      return {
        fileName,
        message: error instanceof HttpError ? error.message : "Upload failed",
      };
    });

    if (failed.length) {
      res.status(207).json({ uploaded: result.uploaded, failed });
      return;
    }
    res.status(201).json(result.uploaded);
  }),
);

mediaRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const m = await Media.findByPk(idParam(req));
    if (!m) throw notFound("Image");
    const body = parse(
      z.object({
        alt: z.string().trim().max(300).optional(),
        title: z.string().trim().max(300).optional(),
        caption: z.string().max(2000).optional(),
        focalX: z.number().int().min(0).max(100).optional(),
        focalY: z.number().int().min(0).max(100).optional(),
      }),
      req.body,
    );
    await m.update(body);
    scheduleRevalidate();
    res.json(m);
  }),
);

/** Replace the file behind an existing image (keeps every reference to it). */
mediaRouter.post(
  "/:id/replace",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const m = await Media.findByPk(idParam(req));
    if (!m) throw notFound("Image");
    if (!req.file) throw new HttpError(400, "Choose an image");
    const fresh = await ingestImage(req.file, { alt: m.alt, title: m.title });
    const oldKey = m.storageKey;
    await m.update({ storageKey: fresh.storageKey, url: fresh.url, width: fresh.width, height: fresh.height, mime: fresh.mime, sizeBytes: fresh.sizeBytes, originalName: fresh.originalName });
    await fresh.destroy();
    await storage.remove(oldKey).catch(() => undefined);
    scheduleRevalidate();
    res.json(m);
  }),
);

mediaRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const m = await Media.findByPk(idParam(req));
    if (!m) throw notFound("Image");
    const usage = await usageOf(m.id);
    if (usage.length) throw new HttpError(409, `This image is used in ${usage.length} place(s). Replace it there first.`, usage);
    await m.destroy();
    await storage.remove(m.storageKey).catch(() => undefined);
    res.status(204).end();
  }),
);

/** Where an image is referenced — shown in the admin and used to block unsafe deletes. */
async function usageOf(mediaId: number) {
  const [cats, brands, tiles, prodImgs, settings] = await Promise.all([
    Category.findAll({ where: { imageId: mediaId }, attributes: ["id", "name"] }),
    Brand.findAll({ where: { imageId: mediaId }, attributes: ["id", "name"] }),
    CategoryBrand.findAll({ where: { imageId: mediaId }, include: [{ model: Brand, as: "brand", attributes: ["name"] }] }),
    ProductImage.findAll({ where: { mediaId }, attributes: ["productId"] }),
    Setting.findAll(),
  ]);
  return [
    ...cats.map((c) => ({ kind: "category", id: c.id, label: `Category: ${c.name}` })),
    ...brands.map((b) => ({ kind: "brand", id: b.id, label: `Brand: ${b.name}` })),
    ...tiles.map((t) => ({ kind: "categoryBrand", id: t.categoryId, label: `Brand tile: ${t.brand?.name ?? ""}` })),
    ...prodImgs.map((p) => ({ kind: "product", id: p.productId, label: `Product #${p.productId}` })),
    ...settings.filter((s) => JSON.stringify(s.value).includes(`"defaultShareImageId":${mediaId}`)).map((s) => ({ kind: "setting", id: 0, label: `Settings: ${s.key}` })),
  ];
}
