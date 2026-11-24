import { validationResult } from 'express-validator'
import { badRequest } from '../utils/errors.js'

export function validate(req, res, next) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  const details = errors.array().map((e) => ({ field: e.path || e.param, message: e.msg }))
  next(badRequest('Please correct the highlighted fields', details))
}
