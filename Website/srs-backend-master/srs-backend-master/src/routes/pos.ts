import { createHash } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { Op, type WhereOptions } from "sequelize";
import { z } from "zod";
import { asyncHandler, HttpError, parse } from "../lib/http.js";
import { logger } from "../lib/logger.js";
import { slugify } from "../lib/slug.js";
import { requirePosDevice } from "../middleware/pos-auth.js";
import {
  Category,
  Media,
  PosCustomer,
  Product,
  ProductImage,
  Sale,
  SaleItem,
  SalePayment,
  sequelize,
} from "../models/index.js";
import { ingestImage, MAX_UPLOAD_BYTES } from "../services/media.js";
import { storage } from "../services/storage/index.js";

export const posRouter = Router();

const productImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});
export const posProductBody = z.object({
  name: z.string().trim().min(1).max(200),
  barcode: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.string().trim().max(64).nullable().default(null),
  ),
  price: z.coerce.number().finite().min(0).max(9_999_999_999.99),
  collectionSlug: z.string().trim().min(1).max(160),
});

const money = z.number().finite().min(0).max(9_999_999_999.99);
const phone = z
  .string()
  .trim()
  .min(5)
  .max(40)
  .regex(/^\+?[0-9\s().-]+$/, "Enter a valid phone number");
const customerBody = z.object({
  name: z.string().trim().min(1).max(200),
  phone,
});
export const saleBody = z.object({
  billId: z.string().uuid(),
  paymentMethod: z.enum(["cash", "qr"]),
  amountPaid: money,
  customer: customerBody.optional(),
  items: z
    .array(
      z.object({
        productSlug: z.string().trim().min(1).max(160).nullable(),
        name: z.string().trim().min(1).max(200),
        quantity: z.number().int().min(1).max(2_147_483_647),
        unitPrice: money,
      }),
    )
    .min(1)
    .max(500),
});

export const salesQuery = z
  .object({
    from: z.string().datetime({ offset: true }).optional(),
    to: z.string().datetime({ offset: true }).optional(),
    customerId: z.coerce.number().int().positive().optional(),
  })
  .superRefine((query, context) => {
    if (Boolean(query.from) !== Boolean(query.to)) {
      context.addIssue({
        code: "custom",
        message: "Both from and to are required for a date range",
      });
    } else if (query.from && query.to && query.from >= query.to) {
      context.addIssue({
        code: "custom",
        message: "The end of the date range must be after its start",
      });
    }
  });

export const paymentBody = z.object({
  idempotencyKey: z.string().uuid(),
  amount: z.number().finite().min(0.01).max(9_999_999_999.99),
  paymentMethod: z.enum(["cash", "qr"]).nullable().optional(),
});

type ParsedSale = z.infer<typeof saleBody>;

const toCents = (value: number) => Math.round(value * 100);
const fromCents = (value: number) => Number((value / 100).toFixed(2));

function normalizePhone(value: string) {
  const normalized = value.replace(/\D/g, "");
  if (normalized.length < 5 || normalized.length > 15) {
    throw new HttpError(422, "Phone number must contain 5 to 15 digits");
  }
  return normalized;
}

function requestHash(body: ParsedSale, amountPaidCents: number) {
  const normalized = {
    paymentMethod: body.paymentMethod,
    amountPaidCents,
    items: body.items.map((item) => ({
      productSlug: item.productSlug,
      name: item.name,
      quantity: item.quantity,
      unitPriceCents: toCents(item.unitPrice),
    })),
    ...(body.customer
      ? {
          customer: {
            name: body.customer.name,
            phone: normalizePhone(body.customer.phone),
          },
        }
      : {}),
  };
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

function saleJson(sale: Sale) {
  return {
    billId: sale.billId,
    total: sale.total,
    paymentMethod: sale.paymentMethod,
    amountPaid: sale.amountPaid,
    pendingAmount: sale.pendingAmount,
    createdAt: sale.createdAt,
    customer: sale.customer
      ? {
          id: sale.customer.id,
          name: sale.customer.name,
          phone: sale.customer.phone,
        }
      : null,
    items: (sale.items ?? []).map((item) => ({
      productSlug: item.productSlug,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      stockAfter: item.stockAfter,
    })),
    payments: (sale.payments ?? []).map((payment) => ({
      idempotencyKey: payment.idempotencyKey,
      amount: payment.amount,
      paymentMethod: payment.paymentMethod,
      paidAt: payment.paidAt,
    })),
  };
}

posRouter.post(
  "/products",
  requirePosDevice,
  productImageUpload.single("image"),
  asyncHandler(async (req, res) => {
    const body = parse(posProductBody, req.body);
    const category = await Category.findOne({
      where: { slug: body.collectionSlug, active: true },
    });
    if (!category) throw new HttpError(422, "Choose an active product category");

    const sku = body.barcode?.toUpperCase() ?? null;
    if (
      sku &&
      (await Product.findOne({
        where: sequelize.where(
          sequelize.fn("lower", sequelize.col("sku")),
          sku.toLowerCase(),
        ),
      }))
    ) {
      throw new HttpError(
        409,
        `A product with barcode/SKU "${body.barcode}" already exists`,
      );
    }

    let media: Media | null = null;
    if (req.file) {
      media = await ingestImage(req.file, {
        alt: body.name,
        title: body.name,
      });
    }

    try {
      const product = await sequelize.transaction(async (transaction) => {
        const baseSlug = slugify(body.name).slice(0, 160) || "product";
        let slug = baseSlug;
        let suffix = 2;
        while (await Product.findOne({ where: { slug }, transaction })) {
          const suffixText = `-${suffix++}`;
          slug = `${baseSlug.slice(0, 160 - suffixText.length)}${suffixText}`;
        }

        const created = await Product.create(
          {
            name: body.name,
            slug,
            sku,
            categoryId: category.id,
            subcategoryId: null,
            brandId: null,
            price: body.price,
            stock: 0,
            inStock: false,
            active: true,
            showOnWebsite: false,
            showInApp: true,
          },
          { transaction },
        );
        if (media) {
          await ProductImage.create(
            {
              productId: created.id,
              mediaId: media.id,
              alt: body.name,
              position: 0,
            },
            { transaction },
          );
        }
        return created;
      });

      res.status(201).json({
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        showInApp: product.showInApp,
        collection: category.slug,
        price: product.price,
        stock: product.stock,
        inStock: product.inStock,
        images: media
          ? [
              {
                src: media.url,
                width: media.width,
                height: media.height,
                alt: media.alt,
              },
            ]
          : [],
      });
    } catch (error) {
      if (media) {
        try {
          await media.destroy();
          await storage.remove(media.storageKey);
        } catch (cleanupError) {
          logger.error(
            { err: cleanupError, mediaId: media.id },
            "Could not clean up uploaded product image after product creation failed",
          );
        }
      }
      throw error;
    }
  }),
);

posRouter.get(
  "/customers",
  requirePosDevice,
  asyncHandler(async (_req, res) => {
    const customers = await PosCustomer.findAll({ order: [["name", "ASC"]] });
    const customerIds = customers.map((customer) => customer.id);
    const sales = customerIds.length
      ? await Sale.findAll({
          where: { customerId: { [Op.in]: customerIds }, ledgered: true },
          attributes: ["customerId", "pendingAmount"],
        })
      : [];
    const dueByCustomer = new Map<number, number>();
    for (const sale of sales) {
      if (sale.customerId == null) continue;
      dueByCustomer.set(
        sale.customerId,
        (dueByCustomer.get(sale.customerId) ?? 0) + toCents(sale.pendingAmount),
      );
    }

    res.json({
      customers: customers.map((customer) => ({
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        dueAmount: fromCents(dueByCustomer.get(customer.id) ?? 0),
      })),
    });
  }),
);

posRouter.get(
  "/sales",
  requirePosDevice,
  asyncHandler(async (req, res) => {
    const query = parse(salesQuery, req.query);
    const where: WhereOptions<Sale> = {
      ledgered: true,
      ...(query.customerId ? { customerId: query.customerId } : {}),
      ...(query.from && query.to
        ? {
            createdAt: {
              [Op.gte]: new Date(query.from),
              [Op.lt]: new Date(query.to),
            },
          }
        : {}),
    };
    const sales = await Sale.findAll({
      where,
      include: [
        { model: PosCustomer, as: "customer" },
        { model: SaleItem, as: "items" },
        { model: SalePayment, as: "payments", separate: true, order: [["paidAt", "ASC"]] },
      ],
      order: [["createdAt", "DESC"], ["id", "DESC"]],
    });
    const totalSales = sales.reduce((sum, sale) => sum + toCents(sale.total), 0);
    const amountCollected = sales.reduce(
      (sum, sale) => sum + toCents(sale.amountPaid),
      0,
    );
    const outstandingDue = sales.reduce(
      (sum, sale) => sum + toCents(sale.pendingAmount),
      0,
    );

    res.json({
      sales: sales.map(saleJson),
      summary: {
        billCount: sales.length,
        totalSales: fromCents(totalSales),
        amountCollected: fromCents(amountCollected),
        outstandingDue: fromCents(outstandingDue),
      },
    });
  }),
);

posRouter.post(
  "/sales",
  requirePosDevice,
  asyncHandler(async (req, res) => {
    const body = parse(saleBody, req.body);
    const itemCents = body.items.map((item) => toCents(item.unitPrice) * item.quantity);
    const totalCents = itemCents.reduce((total, line) => total + line, 0);
    if (!Number.isSafeInteger(totalCents) || totalCents > 999_999_999_999) {
      throw new HttpError(422, "Bill total is outside the supported range");
    }
    const amountPaidCents = toCents(body.amountPaid);
    if (amountPaidCents > totalCents) {
      throw new HttpError(422, "Amount paid cannot exceed the bill total");
    }
    const total = fromCents(totalCents);
    const amountPaid = fromCents(amountPaidCents);
    const pendingAmount = fromCents(totalCents - amountPaidCents);
    const hash = requestHash(body, amountPaidCents);
    const managedQuantities = new Map<string, number>();
    for (const item of body.items) {
      if (item.productSlug) {
        managedQuantities.set(
          item.productSlug,
          (managedQuantities.get(item.productSlug) ?? 0) + item.quantity,
        );
      }
    }

    const result = await sequelize.transaction(async (transaction) => {
      await sequelize.query("SELECT pg_advisory_xact_lock(hashtext(:billId))", {
        replacements: { billId: body.billId },
        transaction,
      });

      const existing = await Sale.findOne({
        where: { billId: body.billId },
        include: [
          { model: SaleItem, as: "items" },
          { model: SalePayment, as: "payments" },
          { model: PosCustomer, as: "customer" },
        ],
        transaction,
      });
      if (existing) {
        if (existing.posDeviceId !== req.posDevice!.id || existing.requestHash !== hash) {
          throw new HttpError(409, "Bill ID was already used with different bill details");
        }
        return { sale: existing, duplicate: true, stock: null };
      }

      const products = new Map<string, Product>();
      const slugs = [...managedQuantities.keys()].sort();
      for (const slug of slugs) {
        const product = await Product.findOne({
          where: { slug },
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!product) throw new HttpError(422, `Unknown product: ${slug}`);
        const quantity = managedQuantities.get(slug)!;
        if (product.stock < quantity) {
          throw new HttpError(409, `Insufficient stock for ${product.name}; available: ${product.stock}`);
        }
        products.set(slug, product);
      }

      let customer: PosCustomer | null = null;
      if (body.customer) {
        const phoneNormalized = normalizePhone(body.customer.phone);
        const [matchedCustomer] = await PosCustomer.findOrCreate({
          where: { phoneNormalized },
          defaults: {
            name: body.customer.name,
            phone: body.customer.phone,
            phoneNormalized,
          },
          transaction,
        });
        customer = matchedCustomer;
        if (
          customer.name !== body.customer.name ||
          customer.phone !== body.customer.phone
        ) {
          await customer.update(
            { name: body.customer.name, phone: body.customer.phone },
            { transaction },
          );
        }
      }

      const sale = await Sale.create(
        {
          billId: body.billId,
          requestHash: hash,
          posDeviceId: req.posDevice!.id,
          customerId: customer?.id ?? null,
          ledgered: true,
          paymentMethod: body.paymentMethod,
          total,
          amountPaid,
          pendingAmount,
        },
        { transaction },
      );

      if (amountPaidCents > 0) {
        await SalePayment.create(
          {
            saleId: sale.id,
            idempotencyKey: `initial:${body.billId}`,
            amount: amountPaid,
            paymentMethod: body.paymentMethod,
            paidAt: sale.createdAt,
          },
          { transaction },
        );
      }

      const stockAfter = new Map<string, number>();
      for (const slug of slugs) {
        const product = products.get(slug)!;
        const nextStock = product.stock - managedQuantities.get(slug)!;
        await product.update({ stock: nextStock, inStock: nextStock > 0 }, { transaction });
        stockAfter.set(slug, nextStock);
      }

      await SaleItem.bulkCreate(
        body.items.map((item, index) => {
          const product = item.productSlug ? products.get(item.productSlug) : undefined;
          return {
            saleId: sale.id,
            productId: product?.id ?? null,
            productSlug: item.productSlug,
            name: item.name,
            quantity: item.quantity,
            unitPrice: fromCents(toCents(item.unitPrice)),
            lineTotal: fromCents(itemCents[index]),
            stockAfter: item.productSlug ? stockAfter.get(item.productSlug)! : null,
          };
        }),
        { transaction },
      );

      await sale.reload({
        include: [
          { model: SaleItem, as: "items" },
          { model: SalePayment, as: "payments" },
          { model: PosCustomer, as: "customer" },
        ],
        transaction,
      });
      return {
        sale,
        duplicate: false,
        stock: slugs.map((slug) => ({ productSlug: slug, quantity: stockAfter.get(slug)! })),
      };
    });

    const stock =
      result.stock ??
      (await Product.findAll({
        where: { slug: { [Op.in]: [...new Set((result.sale.items ?? []).map((item) => item.productSlug).filter((slug): slug is string => !!slug))] } },
        attributes: ["slug", "stock"],
      })).map((product) => ({ productSlug: product.slug, quantity: product.stock }));

    res.status(result.duplicate ? 200 : 201).json({
      sale: saleJson(result.sale),
      stock,
      replayed: result.duplicate,
    });
  }),
);

posRouter.post(
  "/sales/:billId/payments",
  requirePosDevice,
  asyncHandler(async (req, res) => {
    const body = parse(paymentBody, req.body);
    const result = await sequelize.transaction(async (transaction) => {
      await sequelize.query(
        "SELECT pg_advisory_xact_lock(hashtext(:idempotencyKey))",
        { replacements: { idempotencyKey: body.idempotencyKey }, transaction },
      );

      const sale = await Sale.findOne({
        where: { billId: req.params.billId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!sale) throw new HttpError(404, "Bill not found");

      const existing = await SalePayment.findOne({
        where: { idempotencyKey: body.idempotencyKey },
        transaction,
      });
      if (existing) {
        if (
          existing.saleId !== sale.id ||
          toCents(existing.amount) !== toCents(body.amount)
        ) {
          throw new HttpError(409, "Payment request ID was already used");
        }
        await sale.reload({
          include: [
            { model: SaleItem, as: "items" },
            { model: SalePayment, as: "payments" },
            { model: PosCustomer, as: "customer" },
          ],
          transaction,
        });
        return { sale, payment: existing, duplicate: true };
      }

      const amountCents = toCents(body.amount);
      const pendingCents = toCents(sale.pendingAmount);
      if (amountCents > pendingCents) {
        throw new HttpError(409, "Payment cannot exceed the remaining due");
      }

      const payment = await SalePayment.create(
        {
          saleId: sale.id,
          idempotencyKey: body.idempotencyKey,
          amount: fromCents(amountCents),
          paymentMethod: body.paymentMethod ?? null,
          paidAt: new Date(),
        },
        { transaction },
      );
      await sale.update(
        {
          amountPaid: fromCents(toCents(sale.amountPaid) + amountCents),
          pendingAmount: fromCents(pendingCents - amountCents),
        },
        { transaction },
      );
      await sale.reload({
        include: [
          { model: SaleItem, as: "items" },
          { model: SalePayment, as: "payments" },
          { model: PosCustomer, as: "customer" },
        ],
        transaction,
      });
      return { sale, payment, duplicate: false };
    });

    res.status(result.duplicate ? 200 : 201).json({
      sale: saleJson(result.sale),
      payment: {
        idempotencyKey: result.payment.idempotencyKey,
        amount: result.payment.amount,
        paymentMethod: result.payment.paymentMethod,
        paidAt: result.payment.paidAt,
      },
      replayed: result.duplicate,
    });
  }),
);
