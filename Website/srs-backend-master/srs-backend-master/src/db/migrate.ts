import { umzug } from "./umzug.js";
import { sequelize } from "../models/index.js";
import { logger } from "../lib/logger.js";

const cmd = process.argv[2] ?? "up";

try {
  if (cmd === "up") {
    const done = await umzug.up();
    logger.info(`Applied ${done.length} migration(s)`);
  } else if (cmd === "down") {
    const done = await umzug.down();
    logger.info(`Reverted ${done.length} migration(s)`);
  } else {
    throw new Error(`Unknown command "${cmd}" (use up | down)`);
  }
} catch (err) {
  logger.error(err);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
