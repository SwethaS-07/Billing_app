/** Site questions and settings. */
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, notFound, parse } from "../../lib/http.js";
import { syncChildren } from "../../lib/sync.js";
import { Faq, Setting, sequelize } from "../../models/index.js";
import { settingSchemas, type SettingKey } from "../../services/content-schemas.js";
import { readSettings } from "../../services/public.js";
import { scheduleRevalidate } from "../../services/revalidate.js";

export const faqsRouter = Router();
export const settingsRouter = Router();

/* -------------------------------------------------------------- site faqs */

faqsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await Faq.findAll({ where: { scope: "site" }, order: [["position", "ASC"], ["id", "ASC"]] }));
  }),
);

/** Saves the whole ordered list (add / edit / remove / reorder in one request). */
faqsRouter.put(
  "/",
  asyncHandler(async (req, res) => {
    const { items } = parse(
      z.object({
        items: z
          .array(
            z.object({
              id: z.number().int().positive().optional().nullable(),
              question: z.string().trim().min(1).max(300),
              answer: z.string().min(1).max(5000),
              showOnHome: z.boolean().default(false),
              active: z.boolean().default(true),
            }),
          )
          .max(200),
      }),
      req.body,
    );
    await sequelize.transaction((t) => syncChildren(Faq, { scope: "site" }, items, { scope: "site", ownerId: null }, t));
    scheduleRevalidate();
    res.json(await Faq.findAll({ where: { scope: "site" }, order: [["position", "ASC"]] }));
  }),
);

/* --------------------------------------------------------------- settings */

settingsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await readSettings());
  }),
);

settingsRouter.put(
  "/:key",
  asyncHandler(async (req, res) => {
    const key = String(req.params.key);
    if (!(key in settingSchemas)) throw notFound("Setting");
    const value = parse(settingSchemas[key as SettingKey], req.body) as Record<string, unknown>;
    await Setting.upsert({ key, value });
    scheduleRevalidate();
    res.json(value);
  }),
);
