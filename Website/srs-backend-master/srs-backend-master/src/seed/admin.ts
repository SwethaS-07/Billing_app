/**
 * Creates the first administrator in the database (idempotent: does nothing once any user exists).
 *
 *   npm run seed:admin
 *
 * The account is defined here, not in .env. Only the bcrypt hash is stored. If ADMIN_PASSWORD is not
 * provided, a random password is generated and printed once; sign in, then change it with
 * POST /api/v1/admin/auth/change-password.
 */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { logger } from "../lib/logger.js";
import { User, sequelize } from "../models/index.js";

export const DEFAULT_ADMIN = { name: "Administrator", email: "sriramshankha@gmail.com", role: "admin" as const };

export async function ensureAdmin() {
  if ((await User.count()) > 0) return null;
  const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN.email).trim().toLowerCase();
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD || randomBytes(12).toString("base64url");
  await User.create({ name: DEFAULT_ADMIN.name, email, passwordHash: await bcrypt.hash(password, 12), role: DEFAULT_ADMIN.role, lastLoginAt: null });
  logger.info(`Created admin ${email}`);
  if (generated) logger.warn(`Generated password (shown once, not stored): ${password}`);
  return { email, generated };
}

// Run directly: `npm run seed:admin`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  ensureAdmin()
    .then((r) => {
      if (!r) logger.info("Users already exist — nothing to do");
    })
    .catch((e) => {
      logger.error(e);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
