import type { NextFunction, Request, Response } from "express";
import { BaseError, ForeignKeyConstraintError, UniqueConstraintError, ValidationError } from "sequelize";
import multer from "multer";
import { HttpError } from "../lib/http.js";
import { logger } from "../lib/logger.js";
import { isProd } from "../config/env.js";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: `No route for ${req.method} ${req.path}` });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof UniqueConstraintError) {
    const fields = Object.keys(err.fields ?? {}).join(", ");
    return res.status(409).json({ error: `Already in use: ${fields || "a unique value"}`, details: err.errors.map((e) => ({ path: e.path, message: e.message })) });
  }
  if (err instanceof ForeignKeyConstraintError) {
    return res.status(409).json({ error: "This item is still used elsewhere (for example by products) and cannot be removed." });
  }
  if (err instanceof ValidationError) {
    return res.status(422).json({ error: "Validation failed", details: err.errors.map((e) => ({ path: e.path, message: e.message })) });
  }
  if (err instanceof multer.MulterError) {
    return res.status(413).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 20 MB)" : err.message });
  }
  if (err instanceof SyntaxError && "body" in (err as object)) {
    return res.status(400).json({ error: "Malformed JSON body" });
  }
  logger.error({ err, path: req.path }, "Unhandled error");
  const message = err instanceof BaseError || !isProd ? (err as Error).message : "Something went wrong";
  return res.status(500).json({ error: message });
}
