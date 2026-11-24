import { timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { query, queryOne } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { forbidden, unauthorized } from '../utils/errors.js'
import { success } from '../utils/response.js'

const publicUser = (admin) => ({
  id: admin.id,
  name: admin.name,
  email: admin.email,
  role: admin.role,
})

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const admin = await queryOne(
    'SELECT id, name, email, password_hash, role, is_active FROM admins WHERE email = :email LIMIT 1',
    { email },
  )

  if (!admin || !admin.is_active || !(await bcrypt.compare(password, admin.password_hash))) {
    throw unauthorized('Invalid email or password')
  }

  const token = jwt.sign({ sub: admin.id, role: admin.role }, env.jwt.secret, { expiresIn: env.jwt.expiresIn })
  await query('UPDATE admins SET last_login_at = NOW() WHERE id = :id', { id: admin.id })

  return success(res, { token, user: publicUser(admin) }, 'Signed in successfully')
})

export const me = asyncHandler(async (req, res) => {
  const admin = await queryOne(
    'SELECT id, name, email, role, is_active, last_login_at FROM admins WHERE id = :id LIMIT 1',
    { id: req.user.id },
  )
  if (!admin) throw unauthorized('Account not found')
  return success(res, publicUser(admin))
})

const keysMatch = (provided, expected) => {
  const a = Buffer.from(String(provided || ''))
  const b = Buffer.from(String(expected || ''))
  return a.length === b.length && timingSafeEqual(a, b)
}

// Registration is open for the very first admin (bootstrap), and optionally
// for later admins when ADMIN_REGISTRATION_KEY is configured on the server.
export const registrationStatus = asyncHandler(async (req, res) => {
  const row = await queryOne('SELECT COUNT(*) AS total FROM admins')
  const adminCount = Number(row?.total || 0)
  const inviteRequired = adminCount > 0 && Boolean(env.adminRegistrationKey)
  return success(res, {
    allowed: adminCount === 0 || inviteRequired,
    inviteRequired,
    adminCount,
  })
})

export const register = asyncHandler(async (req, res) => {
  const row = await queryOne('SELECT COUNT(*) AS total FROM admins')
  const adminCount = Number(row?.total || 0)
  const isFirstAdmin = adminCount === 0

  if (!isFirstAdmin) {
    if (!env.adminRegistrationKey) {
      throw forbidden('Registration is closed. Ask an existing administrator to create your account.')
    }
    if (!keysMatch(req.body.registrationKey, env.adminRegistrationKey)) {
      throw forbidden('Invalid registration key')
    }
  }

  const passwordHash = await bcrypt.hash(req.body.password, 12)
  const role = isFirstAdmin ? 'super_admin' : 'admin'
  const result = await query(
    'INSERT INTO admins (name, email, password_hash, role) VALUES (:name, :email, :hash, :role)',
    { name: req.body.name.trim(), email: req.body.email, hash: passwordHash, role },
  )

  return success(res, {
    id: result.insertId,
    name: req.body.name.trim(),
    email: req.body.email,
    role,
  }, 'Admin account created. Sign in with your new credentials.', 201)
})

// JWT is stateless: the client discards the token. The endpoint exists so the
// frontend has one consistent place to perform sign-out and clear preferences.
export const logout = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store')
  return success(res, null, 'Signed out successfully')
})
