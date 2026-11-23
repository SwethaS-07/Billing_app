import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { env } from '../config/env.js'

// `--keep-admins` loads the demo catalogue without deleting the admin accounts
// created through the UI. Useful after registering your own first admin.
const keepAdmins = process.argv.includes('--keep-admins')
let sql = await readFile(new URL('../../../database/seed.sql', import.meta.url), 'utf8')

if (keepAdmins) {
  const lines = sql.split(/\r?\n/)
  const kept = []
  let insideAdminInsert = false
  for (const line of lines) {
    if (/DELETE FROM `admins`;/.test(line)) continue
    if (/^-- Admin login:/.test(line)) {
      insideAdminInsert = true
      continue
    }
    if (insideAdminInsert) {
      if (/;\s*$/.test(line)) insideAdminInsert = false
      continue
    }
    kept.push(line)
  }
  sql = kept.join('\n')
}

const connection = await mysql.createConnection({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  multipleStatements: true,
})

try {
  await connection.query(sql)
  console.log(keepAdmins
    ? 'Demo catalogue data loaded. Existing admin accounts were preserved.'
    : 'Demo data loaded. Sign in with admin@arunijone.in / Admin@123')
} finally {
  await connection.end()
}
