import { createHash } from "node:crypto";
import { Router } from "express";
import { Op } from "sequelize";
import { z } from "zod";
import { asyncHandler, HttpError, parse } from "../lib/http.js";
import { requirePosDevice } from "../middleware/pos-auth.js";
import { Product, Sale, SaleItem, sequelize } from "../models/index.js";

export const posRouter = Router();

const money = z.number().finite().min(0).max(9_999_999_999.99);
const saleBody = z.object({
  billId: z.string().uuid(),
  paymentMethod: z.enum(["cash", "qr"]),
  amountPaid: money,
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

type ParsedSale = z.infer<typeof saleBody>;

const toCents = (value: number) => Math.round(value * 100);
const fromCents = (value: number) => Number((value / 100).toFixed(2));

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
    items: (sale.items ?? []).map((item) => ({
      productSlug: item.productSlug,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
      stockAfter: item.stockAfter,
    })),
  };
}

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
        include: [{ model: SaleItem, as: "items" }],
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

      const sale = await Sale.create(
        {
          billId: body.billId,
          requestHash: hash,
          posDeviceId: req.posDevice!.id,
          paymentMethod: body.paymentMethod,
          total,
          amountPaid,
          pendingAmount,
        },
        { transaction },
      );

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

      await sale.reload({ include: [{ model: SaleItem, as: "items" }], transaction });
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
