import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { env } from '../config/env.js'

const sql = await readFile(new URL('../../../database/schema.sql', import.meta.url), 'utf8')
const connection = await mysql.createConnection({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  multipleStatements: true,
})

try {
  await connection.query(sql)
  console.log(`Database "${env.db.database}" created and schema applied.`)
} finally {
  await connection.end()
}
