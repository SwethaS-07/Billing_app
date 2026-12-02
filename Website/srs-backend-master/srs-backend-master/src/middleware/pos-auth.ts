import { createHash } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/http.js";
import { PosDevice } from "../models/index.js";

declare global {
  namespace Express {
    interface Request {
      posDevice?: PosDevice;
    }
  }
}

export async function requirePosDevice(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) throw new HttpError(401, "POS device token required");

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const device = await PosDevice.findOne({ where: { tokenHash, active: true } });
    if (!device) throw new HttpError(401, "Invalid or revoked POS device token");

    await device.update({ lastUsedAt: new Date() });
    req.posDevice = device;
    next();
  } catch (error) {
    next(error);
  }
}
