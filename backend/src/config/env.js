import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'

dotenv.config()

const number = (value, fallback) => {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: number(process.env.PORT, 4000),
  apiPrefix: process.env.API_PREFIX || '/api',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: number(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'arunijone_admin',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  // Optional: allows additional admin accounts to be created from /register
  // after the first admin exists. Leave blank to close public registration.
  adminRegistrationKey: process.env.ADMIN_REGISTRATION_KEY || '',
  uploadDir: process.env.UPLOAD_DIR || fileURLToPath(new URL('./uploads', import.meta.url)),
  maxUploadMB: number(process.env.MAX_UPLOAD_MB, 5),
  maxImages: number(process.env.MAX_PRODUCT_IMAGES, 10),
}
