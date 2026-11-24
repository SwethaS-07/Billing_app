import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import routes from './routes/index.js'
import { success } from './utils/response.js'

const app = express()
app.disable('x-powered-by')

const origins = env.corsOrigin.split(',').map((origin) => origin.trim())
app.use(helmet({ crossOriginResourcePolicy: false }))
app.use(cors({ origin: origins, methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }))

app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))
app.use('/uploads', express.static(env.uploadDir, { maxAge: '1d', immutable: false }))

app.get('/api/health', (req, res) => success(res, { status: 'ok', time: new Date().toISOString() }))
app.use(env.apiPrefix, routes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
