import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { umzug } from "./db/umzug.js";
import { logger } from "./lib/logger.js";
import { sequelize } from "./models/index.js";

await sequelize.authenticate();
const pending = await umzug.pending();
if (pending.length) logger.warn(`${pending.length} pending migration(s) — run \`npm run migrate\``);

const server = createApp().listen(env.PORT, () => logger.info(`API ready on http://localhost:${env.PORT}`));

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    logger.info(`${signal} received, shutting down`);
    server.close(() => void sequelize.close().then(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
