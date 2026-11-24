import app from './app.js'
import { env } from './config/env.js'
import { closeDatabase, verifyDatabase } from './config/database.js'

if (!env.jwt.secret) {
  console.error('JWT_SECRET is missing. Copy backend/.env.example to backend/.env and set a long random secret.')
  process.exit(1)
}

try {
  await verifyDatabase()
  const server = app.listen(env.port, () => {
    console.log(`Arunijone API listening on http://localhost:${env.port}${env.apiPrefix}`)
  })

  const shutdown = async () => {
    server.close(async () => {
      await closeDatabase()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
} catch (error) {
  console.error('Unable to connect to MySQL:', error.message)
  console.error('Check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME in backend/.env')
  process.exit(1)
}
