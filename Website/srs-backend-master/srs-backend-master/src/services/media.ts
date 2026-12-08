import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { env } from "../config/env.js";
import { HttpError } from "../lib/http.js";
import { slugify } from "../lib/slug.js";
import { Media } from "../models/index.js";
import { storage } from "./storage/index.js";
import { assertProductionMediaUrl } from "./storage/supabase-url.js";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/tiff"]);
/** Longest edge kept in storage — the website's image optimizer resizes per device from this master. */
const MAX_EDGE = 2400;

export async function ingestImageBatch<T extends { originalname: string }, R>(
  files: readonly T[],
  ingest: (file: T) => Promise<R>,
) {
  const uploaded: R[] = [];
  const failed: { fileName: string; error: unknown }[] = [];

  for (const file of files) {
    try {
      uploaded.push(await ingest(file));
    } catch (error) {
      failed.push({ fileName: file.originalname, error });
    }
  }

  return { uploaded, failed };
}

/**
 * Normalises an upload (EXIF rotation, size cap, WebP) and stores it.
 * Returns the saved Media row; only its URL + metadata live in the database.
 */
export async function ingestImage(file: { buffer: Buffer; mimetype: string; originalname: string }, meta: { alt?: string; title?: string } = {}) {
  if (!ACCEPTED.has(file.mimetype)) throw new HttpError(415, `Unsupported image type: ${file.mimetype}`);

  let pipeline = sharp(file.buffer, { failOn: "error" }).rotate();
  const info = await pipeline.metadata().catch(() => {
    throw new HttpError(422, "The file is not a readable image");
  });
  if ((info.width ?? 0) > MAX_EDGE || (info.height ?? 0) > MAX_EDGE) {
    pipeline = pipeline.resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });
  }
  const { data, info: out } = await pipeline.webp({ quality: 85, effort: 5 }).toBuffer({ resolveWithObject: true });

  const base = slugify(file.originalname.replace(/\.[^.]+$/, "")) || "image";
  const now = new Date();
  const key = `${env.STORAGE_DRIVER === "s3" ? `${env.S3_PREFIX}/` : ""}${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${base}-${randomUUID().slice(0, 8)}.webp`;
  const stored = await storage.put(key, data, "image/webp");
  if (env.NODE_ENV === "production") {
    assertProductionMediaUrl(stored.url, env.S3_PUBLIC_URL!);
  }

  const readable = base.replace(/-/g, " ");
  return Media.create({
    storageKey: stored.key,
    url: stored.url,
    width: out.width,
    height: out.height,
    mime: "image/webp",
    sizeBytes: data.length,
    originalName: file.originalname.slice(0, 255),
    alt: meta.alt ?? readable,
    title: meta.title ?? readable,
  });
}
