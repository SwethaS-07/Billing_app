import { Router } from "express";
import { asyncHandler } from "../lib/http.js";
import { publicAppProducts, publicCollections, publicProducts, publicSite, siteFaqs } from "../services/public.js";

/**
 * Read-only API for the website. Responses are small and change only when an admin saves,
 * so they carry short cache headers; the website additionally caches them until it is told to revalidate.
 */
export const publicRouter = Router();

publicRouter.use((_req, res, next) => {
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=300");
  next();
});

publicRouter.get("/site", asyncHandler(async (_req, res) => res.json(await publicSite())));
publicRouter.get("/collections", asyncHandler(async (_req, res) => res.json(await publicCollections())));
publicRouter.get("/products", asyncHandler(async (_req, res) => res.json(await publicProducts())));
publicRouter.get("/app-products", asyncHandler(async (_req, res) => res.json(await publicAppProducts())));
publicRouter.get("/faqs", asyncHandler(async (_req, res) => res.json(await siteFaqs())));
