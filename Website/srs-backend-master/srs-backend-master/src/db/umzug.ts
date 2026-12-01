import { SequelizeStorage, Umzug } from "umzug";
import { sequelize } from "../models/index.js";
import { logger } from "../lib/logger.js";
import * as m0001 from "./migrations/0001-init.js";
import * as m0002 from "./migrations/0002-drop-pages.js";

/** Migrations are listed explicitly so they bundle cleanly and run in a fixed order. */
const migrations = [
  { name: "0001-init", ...m0001 },
  { name: "0002-drop-pages", ...m0002 },
];

export const umzug = new Umzug({
  migrations: migrations.map((m) => ({
    name: m.name,
    up: () => m.up(sequelize),
    down: () => m.down(sequelize),
  })),
  storage: new SequelizeStorage({ sequelize, tableName: "migrations" }),
  logger: { info: (o) => logger.info(o), warn: (o) => logger.warn(o), error: (o) => logger.error(o), debug: () => {} },
});
