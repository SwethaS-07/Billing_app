import { ApiError } from '../utils/errors.js'
import { fail } from '../utils/response.js'

export function notFoundHandler(req, res) {
  return fail(res, 404, `Route ${req.method} ${req.path} was not found`, 'ROUTE_NOT_FOUND')
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)

  if (error instanceof ApiError) {
    return fail(res, error.status, error.message, error.code, error.details)
  }

  if (error.code === 'LIMIT_FILE_SIZE') {
    return fail(res, 400, `Each file must be smaller than ${process.env.MAX_UPLOAD_MB || 5} MB`, 'FILE_TOO_LARGE')
  }
  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
    return fail(res, 400, 'Too many or unexpected files uploaded', 'FILE_COUNT')
  }
  if (error.message?.includes('Only JPG') || error.message?.includes('Only CSV')) {
    return fail(res, 400, error.message, 'INVALID_FILE_TYPE')
  }
  if (error.code === 'ER_DUP_ENTRY') {
    const match = error.message?.match(/Duplicate entry '([^']+)' for key '([^']+)'/)
    return fail(res, 409, `This value already exists: ${match?.[1] || 'duplicate record'}`, 'DUPLICATE_ENTRY', {
      field: match?.[2] || null,
    })
  }
  if (error.code?.startsWith('ER_NO_REFERENCED_ROW') || error.code === 'ER_ROW_IS_REFERENCED_2') {
    return fail(res, 409, 'This record is referenced by other records and cannot be changed', 'REFERENCE_CONSTRAINT')
  }
  if (error.code === 'PROTOCOL_CONNECTION_LOST' || error.code === 'ECONNREFUSED' || error.code === 'ER_ACCESS_DENIED_ERROR') {
    return fail(res, 503, 'Database is unavailable. Check MySQL configuration and try again.', 'DATABASE_UNAVAILABLE')
  }
  if (error.type === 'entity.parse.failed') {
    return fail(res, 400, 'Malformed request body', 'INVALID_JSON')
  }

  console.error('[unhandled error]', error)
  return fail(res, 500, 'Something went wrong. Please try again.', 'INTERNAL_ERROR')
}
