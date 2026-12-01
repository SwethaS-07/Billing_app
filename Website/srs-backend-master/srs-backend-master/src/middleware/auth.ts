import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { HttpError } from "../lib/http.js";
import { User, type Role } from "../models/index.js";

type TokenPayload = { sub: number; role: Role };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export const signToken = (user: User) =>
  jwt.sign({ sub: user.id, role: user.role } satisfies TokenPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
    issuer: "iskcon-backend",
    audience: "iskcon-admin",
  });

/** Requires a valid Bearer token for an active user. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) throw new HttpError(401, "Not signed in");
    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, { issuer: "iskcon-backend", audience: "iskcon-admin" }) as unknown as TokenPayload;
    } catch {
      throw new HttpError(401, "Session expired — please sign in again");
    }
    const user = await User.findByPk(payload.sub);
    if (!user || !user.active) throw new HttpError(401, "Account disabled");
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) =>
    req.user && roles.includes(req.user.role) ? next() : next(new HttpError(403, "You do not have permission for this action"));
