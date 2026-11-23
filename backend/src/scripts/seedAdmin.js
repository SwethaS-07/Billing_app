import bcrypt from 'bcryptjs'
import { query, closeDatabase } from '../config/database.js'

const [name, email, password] = process.argv.slice(2)
if (!name || !email || !password) {
  console.error('Usage: npm run seed:admin -- "Admin Name" "email@example.com" "YourPassword"')
  process.exit(1)
}
if (password.length < 8) {
  console.error('Password must be at least 8 characters')
  process.exit(1)
}

const hash = await bcrypt.hash(password, 12)
await query(
  `INSERT INTO admins (name, email, password_hash, role) VALUES (:name, :email, :hash, 'super_admin')
   ON DUPLICATE KEY UPDATE name = :name, password_hash = :hash, is_active = 1`,
  { name, email, hash },
)
console.log(`Admin ${email} is ready.`)
await closeDatabase()
