export class ApiError extends Error {
  constructor(status, message, code = 'API_ERROR', details = null) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message, details) => new ApiError(400, message, 'VALIDATION_ERROR', details)
export const unauthorized = (message = 'Authentication required') => new ApiError(401, message, 'UNAUTHORIZED')
export const forbidden = (message = 'You do not have permission to perform this action') => new ApiError(403, message, 'FORBIDDEN')
export const notFound = (message = 'Resource not found') => new ApiError(404, message, 'NOT_FOUND')
export const conflict = (message, details) => new ApiError(409, message, 'CONFLICT', details)
