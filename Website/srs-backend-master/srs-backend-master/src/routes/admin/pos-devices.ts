import { randomBytes, createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { asyncHandler, idParam, notFound, parse } from "../../lib/http.js";
import { PosDevice } from "../../models/index.js";

export const posDevicesRouter = Router();

posDevicesRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const devices = await PosDevice.findAll({
      attributes: ["id", "name", "active", "lastUsedAt", "createdAt"],
      order: [["createdAt", "DESC"]],
    });
    res.json(devices);
  }),
);

posDevicesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const { name } = parse(z.object({ name: z.string().trim().min(1).max(120) }), req.body);
    const token = `pos_${randomBytes(32).toString("base64url")}`;
    const device = await PosDevice.create({
      name,
      tokenHash: createHash("sha256").update(token).digest("hex"),
    });
    res.status(201).json({
      device: {
        id: device.id,
        name: device.name,
        active: device.active,
        createdAt: device.createdAt,
      },
      token,
    });
  }),
);

posDevicesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const device = await PosDevice.findByPk(idParam(req));
    if (!device) throw notFound("POS device");
    await device.update({ active: false });
    res.status(204).end();
  }),
);
