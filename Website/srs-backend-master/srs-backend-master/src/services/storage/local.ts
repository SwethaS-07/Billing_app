import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";
import type { StorageDriver } from "./index.js";

export const UPLOAD_DIR = path.resolve("uploads");

/** Development driver: files under ./uploads, served by the API at /uploads. */
export function localStorage(): StorageDriver {
  const base = env.LOCAL_PUBLIC_URL.replace(/\/$/, "");
  const resolve = (key: string) => {
    const file = path.resolve(UPLOAD_DIR, key);
    if (!file.startsWith(UPLOAD_DIR + path.sep)) throw new Error("Invalid storage key");
    return file;
  };
  return {
    async put(key, body) {
      const file = resolve(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
      return { key, url: `${base}/${key}` };
    },
    async remove(key) {
      await unlink(resolve(key)).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== "ENOENT") throw e;
      });
    },
  };
}
