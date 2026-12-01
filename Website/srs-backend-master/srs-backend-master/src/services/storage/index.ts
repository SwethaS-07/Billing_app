import { env } from "../../config/env.js";
import { localStorage } from "./local.js";
import { s3Storage } from "./s3.js";

export type StoredObject = { key: string; url: string };

export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<StoredObject>;
  remove(key: string): Promise<void>;
}

/** E2E Object Storage (S3 API) in production; local disk for development. */
export const storage: StorageDriver = env.STORAGE_DRIVER === "s3" ? s3Storage() : localStorage();
