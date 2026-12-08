import { z } from "zod";

const bool = z
  .enum(["true", "false", "1", "0"])
  .default("false")
  .transform((v) => v === "true" || v === "1");

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGINS: z.string().default("http://localhost:5173,http://localhost:3000"),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    DB_SSL: bool,
    /** PEM CA certificate for managed Postgres (newlines may be written as a literal backslash-n) */
    DB_SSL_CA: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\\n/g, "\n")),

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().default("12h"),
    ADMIN_EMAIL: z.string().optional(),
    ADMIN_PASSWORD: z.string().optional(),

    STORAGE_DRIVER: z.enum(["local", "s3"]),
    LOCAL_PUBLIC_URL: z.string().default("http://localhost:4000/uploads"),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default("ap-south-1"),
    S3_BUCKET: z.literal("product-image").default("product-image"),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PUBLIC_URL: z.string().optional(),
    S3_PREFIX: z.string().default("media"),

    WEB_URL: z.string().optional(),
    REVALIDATE_SECRET: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.NODE_ENV === "production" && v.STORAGE_DRIVER !== "s3") {
      ctx.addIssue({
        code: "custom",
        path: ["STORAGE_DRIVER"],
        message: "Production must use Supabase Storage (STORAGE_DRIVER=s3)",
      });
    }
    if (v.STORAGE_DRIVER === "s3") {
      for (const k of ["S3_ENDPOINT", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_PUBLIC_URL"] as const) {
        if (!v[k]) ctx.addIssue({ code: "custom", path: [k], message: `${k} is required when STORAGE_DRIVER=s3` });
      }
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";
