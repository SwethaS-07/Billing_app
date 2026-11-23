import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { queryOne } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { forbidden, unauthorized } from '../utils/errors.js'

export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null
  if (!token) throw unauthorized('Please sign in to continue')

  let payload
  try {
    payload = jwt.verify(token, env.jwt.secret)
  } catch (error) {
    throw unauthorized(error.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again' : 'Invalid access token')
  }

  const admin = await queryOne(
    'SELECT id, name, email, role, is_active FROM admins WHERE id = :id LIMIT 1',
    { id: payload.sub },
  )
  if (!admin || !admin.is_active) throw unauthorized('This account is no longer active')

  req.user = { id: admin.id, name: admin.name, email: admin.email, role: admin.role }
  next()
})

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(unauthorized())
  if (roles.length && !roles.includes(req.user.role)) return next(forbidden())
  next()
}
