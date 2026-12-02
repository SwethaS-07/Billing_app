import compression from "compression";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env, isProd } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { adminRouter } from "./routes/admin/index.js";
import { publicRouter } from "./routes/public.js";
import { posRouter } from "./routes/pos.js";
import { UPLOAD_DIR } from "./services/storage/local.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Images are loaded cross-origin by the website and the admin
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  const origins: Array<string | RegExp> = env.CORS_ORIGINS
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  if (!isProd) {
    // Flutter Web's development server can choose a different localhost port.
    origins.push(/^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/);
  }
  app.use(cors({ origin: origins, credentials: false, maxAge: 600 }));
  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/health" }, quietReqLogger: true }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  // Development storage driver serves files from disk; production uses E2E Object Storage URLs.
  if (env.STORAGE_DRIVER === "local") {
    app.use("/uploads", express.static(UPLOAD_DIR, { immutable: true, maxAge: isProd ? "365d" : 0, fallthrough: false }));
  }

  app.use("/api/v1/public", publicRouter);
  app.use("/api/v1/pos", posRouter);
  app.use("/api/v1/admin", adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
