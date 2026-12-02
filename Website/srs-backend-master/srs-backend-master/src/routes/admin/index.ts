import { Router } from "express";
import { asyncHandler } from "../../lib/http.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { Brand, Category, Faq, Media, Product, Subcategory } from "../../models/index.js";
import { lastRevalidation, revalidateNow } from "../../services/revalidate.js";
import { authRouter } from "./auth.js";
import { brandsRouter } from "./brands.js";
import { categoriesRouter } from "./categories.js";
import { faqsRouter, settingsRouter } from "./content.js";
import { mediaRouter } from "./media.js";
import { productsRouter } from "./products.js";
import { posDevicesRouter } from "./pos-devices.js";
import { usersRouter } from "./users.js";

export const adminRouter = Router();

adminRouter.use("/auth", authRouter);

// Everything below requires a signed-in admin or editor.
adminRouter.use(requireAuth);

adminRouter.get(
  "/dashboard",
  asyncHandler(async (_req, res) => {
    const [categories, subcategories, products, activeProducts, outOfStock, brands, media, faqs] = await Promise.all([
      Category.count(),
      Subcategory.count(),
      Product.count(),
      Product.count({ where: { showOnWebsite: true } }),
      Product.count({ where: { showOnWebsite: true, stock: 0 } }),
      Brand.count(),
      Media.count(),
      Faq.count({ where: { scope: "site" } }),
    ]);
    res.json({ counts: { categories, subcategories, products, activeProducts, outOfStock, brands, media, faqs }, lastRevalidation: lastRevalidation() });
  }),
);

/** "Publish now" button: force the website to refresh its content. */
adminRouter.post(
  "/revalidate",
  asyncHandler(async (_req, res) => {
    res.json(await revalidateNow());
  }),
);

adminRouter.use("/media", mediaRouter);
adminRouter.use("/categories", categoriesRouter);
adminRouter.use("/brands", brandsRouter);
adminRouter.use("/products", productsRouter);
adminRouter.use("/pos-devices", requireRole("admin"), posDevicesRouter);
adminRouter.use("/faqs", faqsRouter);
adminRouter.use("/settings", settingsRouter);
adminRouter.use("/users", requireRole("admin"), usersRouter);
