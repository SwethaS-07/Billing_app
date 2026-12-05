
import { Sequelize } from "sequelize";
import { env, isProd } from "../config/env.js";
import { logger } from "../lib/logger.js";

export const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: "postgres",
  logging: isProd ? false : (sql) => logger.debug(sql),
  define: { underscored: true, timestamps: true },
  pool: { max: 10, min: 0, idle: 10_000, acquire: 30_000 },
  dialectOptions: env.DB_SSL
    ? {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      }
    : {},
});
